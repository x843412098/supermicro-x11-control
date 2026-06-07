# 超微 X11 Control

面向 iStoreOS/OpenWrt 的独立 Supermicro X11 系列 IPMI 控制面板。

## 功能

- 独立 Web 控制台，默认端口 `8443`
- iStoreOS 菜单入口：`服务 → 超微 X11 Control`
- 配置 IPMI 地址、账号、密码和 Web 端口
- 检测 `ipmitool` 是否安装并提供安装指引
- 独立账号登录、30 分钟会话、登录限速和 CSRF 防护
- 查看主机电源、温度及风扇转速
- 两个风扇区域独立调速和四种预设
- 开机、正常关机、重启、电源循环和强制断电
- 操作审计日志
- procd 开机自启动

## 兼容环境

- iStoreOS 22.03
- OpenWrt 22.03 及兼容 LuCI CBI 的版本
- Supermicro X11 系列主板
- 已启用网络 IPMI 的 BMC

风扇调速命令目前按 X11SSH-F 验证：

```text
raw 0x30 0x70 0x66 0x01 <zone> <percent>
```

其他型号使用前应确认 BMC 命令兼容。

## 安装 IPK

最新安装包可从 GitHub Releases 下载。

### iStoreOS 网页

1. 打开 iStoreOS 软件包安装页面。
2. 上传：

   ```text
   luci-app-supermicro-x11-control_1.0.4-1_all.ipk
   ```

3. 安装完成后刷新管理页面。
4. 进入 `服务 → 超微 X11 Control`。

### SSH

```sh
opkg install /tmp/luci-app-supermicro-x11-control_1.0.4-1_all.ipk
```

## 初次设置

进入 `服务 → 超微 X11 Control`，填写：

- 主板 IPMI 地址
- IPMI 登录账号
- IPMI 登录密码
- 独立网页端口
- 网页登录账号
- 新的网页登录密码

保存并应用后，点击“打开控制台”。

如果页面显示 `ipmitool 未安装`，通过 SSH 执行：

```sh
opkg update
opkg install ipmitool
```

## 独立控制台

默认地址：

```text
http://iStoreOS-IP:8443
```

风扇或内存温度返回 `No Reading` 时不会显示；安装对应设备并被 BMC
检测到后，项目会在下一次刷新时自动出现。

## 配置文件

LuCI 设置：

```text
/etc/config/x11-control
```

运行时认证配置：

```text
/etc/x11-control/config
```

运行时配置权限为 `600`。网页登录密码仅保存加盐 SHA-256 哈希。

## 卸载

```sh
opkg remove luci-app-supermicro-x11-control
```

## 从源码构建

需要 Python 3：

```sh
python scripts/build.py
```

生成文件：

```text
dist/luci-app-supermicro-x11-control_1.0.4-1_all.ipk
```

## 外网访问

不要把控制端口直接映射到公网。推荐通过 Tailscale 或 WireGuard
进入家庭网络后访问。IPMI 控制具有直接关机和调速权限，应避免暴露。

## 安全提示

- 修改 Supermicro 默认 IPMI 密码。
- 使用独立且高强度的网页登录密码。
- 不要把 IPMI、SSH 或 GitHub Token 写入仓库。
- 强制断电可能导致文件系统或虚拟机数据损坏。
