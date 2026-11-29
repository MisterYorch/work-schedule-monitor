import base64
import json
import os
import re
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone

SUPABASE_URL = "https://YOUR_SUPABASE_PROJECT.supabase.co"
SCHEDULE_URL = "https://YOUR_SCHEDULE_SITE"
COOKIE_NAME = "sb-YOUR_SUPABASE_PROJECT-auth-token"

TZ_KST = timezone(timedelta(hours=9))
TZ_ECT = timezone(timedelta(hours=-5))


def login_supabase(email: str, password: str, anon_key: str) -> dict:
    url = f"{SUPABASE_URL}/auth/v1/token?grant_type=password"
    payload = json.dumps({"email": email, "password": password}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "apikey": anon_key,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        detalle = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Error HTTP {e.code} en Supabase: {detalle}") from e


def build_cookie_header(session_data: dict) -> str:
    raw_json = json.dumps(session_data, separators=(",", ":"))
    b64 = base64.urlsafe_b64encode(raw_json.encode("utf-8")).decode("ascii").rstrip("=")
    value = f"base64-{b64}"
    chunk_size = 3180
    if len(value) <= chunk_size:
        return f"{COOKIE_NAME}={value}"
    chunks = [value[i : i + chunk_size] for i in range(0, len(value), chunk_size)]
    return "; ".join(f"{COOKIE_NAME}.{idx}={chunk}" for idx, chunk in enumerate(chunks))


def fetch_availability_rsc(cookie_header: str, start_date: str, day_date: str) -> str:
    url = f"{SCHEDULE_URL}/availability?start={start_date}&day={day_date}&_rsc=1"
    req = urllib.request.Request(
        url,
        headers={
            "RSC": "1",
            "Cookie": cookie_header,
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.read().decode("utf-8", errors="replace")


def extract_json_after_key(text: str, key: str):
    marker = f'"{key}":'
    pos = text.find(marker)
    if pos == -1:
        return None
    start = pos + len(marker)
    obj, _ = json.JSONDecoder().raw_decode(text, start)
    return obj


def send_ntfy(topic: str, title: str, message: str, priority: str = "high") -> None:
    req = urllib.request.Request(
        f"https://ntfy.sh/{topic}",
        data=message.encode("utf-8"),
        headers={
            "Title": title.encode("utf-8"),
            "Priority": priority,
            "Click": f"{SCHEDULE_URL}/availability",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        print(f"Alerta ntfy enviada (HTTP {resp.status}).")


def main() -> None:
    anon_key = os.environ["SUPABASE_ANON_KEY"].strip()
    email = os.environ["SCHEDULE_EMAIL"].strip()
    password = os.environ["SCHEDULE_PASSWORD"].strip()
    ntfy_topic = os.environ["NTFY_TOPIC"].strip()
    test_mode = os.environ.get("TEST_MODE", "false").lower() == "true"

    session_data = login_supabase(email, password, anon_key)
    cookie_header = build_cookie_header(session_data)

    now_kst = datetime.now(TZ_KST)
    now_ect = datetime.now(TZ_ECT)
    month_start = now_kst.strftime("%Y-%m-01")
    today_kst = now_kst.strftime("%Y-%m-%d")

    rsc_text = fetch_availability_rsc(cookie_header, month_start, today_kst)

    reg_match = re.search(r'"registrationOpen":(true|false)', rsc_text)
    comp_match = re.search(r'"periodComplete":(true|false)', rsc_text)
    if not reg_match:
        raise RuntimeError("No se encontró 'registrationOpen' en la respuesta.")

    registration_open = reg_match.group(1) == "true"
    period_complete = comp_match.group(1) == "true" if comp_match else False
    deadline = extract_json_after_key(rsc_text, "deadline") or {}

    collection_friday = deadline.get("collectionFriday", "")
    marking_start = deadline.get("markingStart", "")
    marking_end = deadline.get("markingEnd", "")
    days_left = deadline.get("daysUntilDeadline", 99)

    # Cierre en hora local de Ecuador (23:59 KST = 09:59 AM Ecuador del mismo día)
    if collection_friday:
        c_dt = datetime.strptime(collection_friday, "%Y-%m-%d")
        deadline_kst = datetime(c_dt.year, c_dt.month, c_dt.day, 23, 59, tzinfo=TZ_KST)
        deadline_ect = deadline_kst.astimezone(TZ_ECT)
        rem = deadline_ect - now_ect
        rem_d = max(0, rem.days)
        rem_h = max(0, rem.seconds // 3600)
        cierre_txt = f"{deadline_ect.strftime('%d/%m/%Y %H:%M')} Ecuador (máx. {collection_friday} KST)"
        restante_txt = f"{rem_d} días y {rem_h} h"
    else:
        cierre_txt = "Desconocido"
        restante_txt = f"D-{days_left}"

    # Contar slots marcados y días vacíos en el período
    marked_slots = 0
    missing_days = []
    total_days = 0
    if marking_start and marking_end:
        target_month_start = f"{marking_start[:7]}-01"
        target_rsc = (
            fetch_availability_rsc(cookie_header, target_month_start, marking_start)
            if target_month_start != month_start
            else rsc_text
        )
        entries = extract_json_after_key(target_rsc, "entries") or []
        counts = Counter(
            e.get("work_date", "")
            for e in entries
            if marking_start <= e.get("work_date", "") <= marking_end
        )
        marked_slots = sum(counts.values())

        cur = datetime.strptime(marking_start, "%Y-%m-%d")
        end_dt = datetime.strptime(marking_end, "%Y-%m-%d")
        while cur <= end_dt:
            d_str = cur.strftime("%Y-%m-%d")
            total_days += 1
            if counts.get(d_str, 0) == 0:
                missing_days.append(cur.strftime("%d/%m"))
            cur += timedelta(days=1)

    if len(missing_days) == total_days and total_days > 0:
        faltan_txt = f"Todos ({len(missing_days)} días sin turnos)"
    elif missing_days:
        faltan_txt = f"{len(missing_days)} días: {', '.join(missing_days)}"
    else:
        faltan_txt = "Ninguno (todos cubiertos)"

    print(
        f"Abierto: {registration_open} | Completo: {period_complete} | "
        f"Slots: {marked_slots} | Faltan: {faltan_txt} | Cierre: {cierre_txt}"
    )

    debe_avisar = test_mode or (registration_open and (not period_complete or marked_slots == 0))
    if debe_avisar:
        prefijo = "[PRUEBA] " if test_mode and not registration_open else ""
        priority = "urgent" if days_left <= 1 else "high"
        estado_txt = "ABIERTO" if registration_open else "CERRADO (simulación)"
        title = f"{prefijo}Work Schedule: faltan {restante_txt}"
        msg = (
            f"Estado: {estado_txt}\n"
            f"Período: {marking_start} al {marking_end}\n"
            f"Cierre: {cierre_txt}\n"
            f"Tiempo restante: {restante_txt}\n"
            f"Turnos marcados: {marked_slots} | Sin marcar: {faltan_txt}"
        )
        send_ntfy(ntfy_topic, title, msg, priority=priority)
    else:
        print("No requiere alerta.")


if __name__ == "__main__":
    main()
