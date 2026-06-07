# Changelog

## 1.0.4 - 2026-06-07

- Added independent IPMI power and fan control dashboard.
- Added iStoreOS LuCI service menu and settings page.
- Added configurable IPMI endpoint, credentials, login account and Web port.
- Added `ipmitool` dependency detection and installation guidance.
- Added live fan, temperature and fan-zone PWM readings.
- Added independent Zone 0 and Zone 1 fan control.
- Added login throttling, CSRF protection and operation audit log.
- Fixed repeated Web port changes requiring a second Save & Apply.
- Fixed transient uhttpd port binding failures during port changes.

