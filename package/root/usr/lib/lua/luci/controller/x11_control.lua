module("luci.controller.x11_control", package.seeall)

function index()
	entry({"admin", "services", "x11-control"},
		cbi("x11-control/settings"),
		_("超微 X11 Control"), 65).dependent = false
end

