local fs = require "nixio.fs"
local sys = require "luci.sys"
local http = require "luci.http"
local uci = require "luci.model.uci".cursor()

m = Map("x11-control", translate("超微 X11 Control"),
	translate("配置独立控制台、IPMI 连接及运行依赖。"))
m.apply_on_parse = false

s = m:section(NamedSection, "main", "x11-control", translate("连接设置"))
s.addremove = false

host = s:option(Value, "ipmi_host", translate("主板 IPMI 地址"))
host.datatype = "ipaddr"
host.rmempty = false

user = s:option(Value, "ipmi_user", translate("IPMI 登录账号"))
user.rmempty = false

password = s:option(Value, "ipmi_password", translate("IPMI 登录密码"))
password.password = true
password.rmempty = false

port = s:option(Value, "web_port", translate("独立网页端口"))
port.datatype = "port"
port.rmempty = false
port.default = "8443"

web_user = s:option(Value, "web_user", translate("网页登录账号"))
web_user.rmempty = false
web_user.default = "admin"

web_password = s:option(Value, "web_password", translate("设置新的网页密码"))
web_password.password = true
web_password.rmempty = true
web_password.placeholder = translate("留空则保持当前密码")
web_password.description = translate("密码只用于生成哈希，保存后不会保留明文。")

status = m:section(SimpleSection, translate("运行状态"))
status.template = "x11-control/status"

local function apply_settings()
	sys.call("/usr/libexec/x11-control-apply >/tmp/x11-control-apply.log 2>&1")
end

function m.on_after_commit(self)
	apply_settings()
end

return m
