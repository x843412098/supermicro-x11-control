from __future__ import annotations

import gzip
import io
import pathlib
import tarfile
import time

REPO = pathlib.Path(__file__).resolve().parents[1]
DATA_ROOT = REPO / "package" / "root"
CONTROL_ROOT = REPO / "package" / "control"
OUTPUT = REPO / "dist" / "luci-app-supermicro-x11-control_1.0.4-1_all.ipk"

EXECUTABLES = {
    "etc/init.d/x11-control",
    "usr/libexec/x11-control-apply",
    "opt/x11-control/www/cgi-bin/action",
    "opt/x11-control/www/cgi-bin/audit",
    "opt/x11-control/www/cgi-bin/health",
    "opt/x11-control/www/cgi-bin/login",
    "opt/x11-control/www/cgi-bin/logout",
    "opt/x11-control/www/cgi-bin/status",
    "postinst",
    "prerm",
}


def make_tar(root: pathlib.Path, control: bool = False) -> bytes:
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.GNU_FORMAT) as tar:
        for path in sorted(root.rglob("*")):
            relative = path.relative_to(root).as_posix()
            arcname = relative if control else f"./{relative}"
            info = tar.gettarinfo(str(path), arcname=arcname)
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            info.mtime = 0
            if path.is_dir():
                info.mode = 0o755
                tar.addfile(info)
            else:
                info.mode = 0o755 if relative in EXECUTABLES else 0o644
                with path.open("rb") as source:
                    tar.addfile(info, source)
    compressed = io.BytesIO()
    with gzip.GzipFile(fileobj=compressed, mode="wb", mtime=0) as gz:
        gz.write(raw.getvalue())
    return compressed.getvalue()


def main() -> None:
    members = [
        ("./debian-binary", b"2.0\n"),
        ("./data.tar.gz", make_tar(DATA_ROOT)),
        ("./control.tar.gz", make_tar(CONTROL_ROOT, control=True)),
    ]
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.GNU_FORMAT) as outer:
        for name, data in members:
            info = tarfile.TarInfo(name)
            info.size = len(data)
            info.mode = 0o644
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            info.mtime = 0
            outer.addfile(info, io.BytesIO(data))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("wb") as target:
        with gzip.GzipFile(fileobj=target, mode="wb", mtime=0) as gz:
            gz.write(raw.getvalue())
    print(OUTPUT)


if __name__ == "__main__":
    main()

