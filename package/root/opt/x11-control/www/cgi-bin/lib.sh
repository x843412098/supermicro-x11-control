#!/bin/sh

CONFIG_FILE="${X11_CONFIG:-/etc/x11-control/config}"
SESSION_DIR="/tmp/x11-control-sessions"
AUDIT_LOG="/var/log/x11-control.log"

json_header() {
	printf 'Content-Type: application/json\r\nCache-Control: no-store\r\n\r\n'
}

json_escape() {
	printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g; s/	/\\t/g'
}

fail_json() {
	code="$1"
	message="$2"
	printf 'Status: %s\r\n' "$code"
	json_header
	printf '{"ok":false,"error":"%s"}\n' "$(json_escape "$message")"
	exit 0
}

load_config() {
	[ -r "$CONFIG_FILE" ] || fail_json "503 Service Unavailable" "服务尚未配置"
	# The installer creates this root-owned shell assignment file.
	. "$CONFIG_FILE"
	: "${IPMI_HOST:?}"
	: "${IPMI_USER:?}"
	: "${IPMI_PASSWORD:?}"
	: "${AUTH_USER:?}"
	: "${AUTH_SALT:?}"
	: "${AUTH_HASH:?}"
	IPMI_INTERFACE="${IPMI_INTERFACE:-lanplus}"
}

read_body() {
	limit=4096
	length="${CONTENT_LENGTH:-0}"
	case "$length" in
		''|*[!0-9]*) fail_json "400 Bad Request" "无效请求" ;;
	esac
	[ "$length" -le "$limit" ] || fail_json "413 Payload Too Large" "请求过大"
	BODY="$(dd bs=1 count="$length" 2>/dev/null)"
}

url_decode() {
	value="${1//+/ }"
	printf '%b' "${value//%/\\x}"
}

form_value() {
	key="$1"
	old_ifs="$IFS"
	IFS='&'
	for pair in $BODY; do
		name="${pair%%=*}"
		if [ "$name" = "$key" ]; then
			value="${pair#*=}"
			IFS="$old_ifs"
			url_decode "$value"
			return 0
		fi
	done
	IFS="$old_ifs"
	return 1
}

random_hex() {
	hexdump -n 24 -e '24/1 "%02x"' /dev/urandom
}

sha256_text() {
	printf '%s' "$1" | sha256sum | awk '{print $1}'
}

cookie_value() {
	key="$1"
	printf '%s' "${HTTP_COOKIE:-}" | tr ';' '\n' | sed 's/^[[:space:]]*//' |
		awk -F= -v key="$key" '$1 == key {sub($1 "=", ""); print; exit}'
}

purge_sessions() {
	now="$(date +%s)"
	mkdir -p "$SESSION_DIR"
	chmod 700 "$SESSION_DIR"
	for file in "$SESSION_DIR"/*; do
		[ -f "$file" ] || continue
		expires="$(cat "$file" 2>/dev/null)"
		case "$expires" in ''|*[!0-9]*) rm -f "$file" ;; *) [ "$expires" -gt "$now" ] || rm -f "$file" ;; esac
	done
}

require_auth() {
	load_config
	purge_sessions
	SESSION_TOKEN="$(cookie_value x11_session)"
	case "$SESSION_TOKEN" in
		''|*[!a-f0-9]*) fail_json "401 Unauthorized" "请先登录" ;;
	esac
	session_file="$SESSION_DIR/$SESSION_TOKEN"
	[ -f "$session_file" ] || fail_json "401 Unauthorized" "登录已过期"
	expires="$(cat "$session_file" 2>/dev/null)"
	now="$(date +%s)"
	[ "${expires:-0}" -gt "$now" ] || {
		rm -f "$session_file"
		fail_json "401 Unauthorized" "登录已过期"
	}
	printf '%s\n' "$((now + 1800))" >"$session_file"
}

require_csrf() {
	form_token="$(form_value csrf)"
	[ "$form_token" = "$SESSION_TOKEN" ] ||
		fail_json "403 Forbidden" "安全令牌无效"
}

ipmi() {
	IPMITOOL_PASSWORD="$IPMI_PASSWORD" ipmitool -I "$IPMI_INTERFACE" \
		-H "$IPMI_HOST" -U "$IPMI_USER" -E "$@" 2>&1
}

audit() {
	action="$1"
	result="$2"
	remote="${REMOTE_ADDR:-unknown}"
	printf '%s remote=%s action=%s result=%s\n' \
		"$(date '+%Y-%m-%dT%H:%M:%S%z')" "$remote" "$action" "$result" >>"$AUDIT_LOG"
}
