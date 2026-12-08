# Suttamutta

District-level news from Karnataka, in English and Kannada.

![Suttamutta mobile preview showing the must-know feed, story viewer, and region tab.](docs/images/1-mustknow-rings-viewer.png)

*UI preview; the displayed stories use sample data.*

Source code: [github.com/vinayakanw/vnw_suttamutta](https://github.com/vinayakanw/vnw_suttamutta).

## Run on a phone

Use Node.js 22.13 or later in an Expo-supported release line. From the
repository root, install the workspace dependencies and start the API:

```powershell
npm run install:all
npm run dev:api
```

In another PowerShell terminal:

```powershell
Set-Location apps\mobile
$env:EXPO_PUBLIC_API_URL = "http://<COMPUTER-LAN-IP>:5000"
npx expo start --lan
```

Replace `<COMPUTER-LAN-IP>` with the computer's IPv4 address from `ipconfig`.
Keep the phone and computer on the same Wi-Fi network, then scan Expo's QR
code with Expo Go. Do not use `localhost` as the API address on a physical
phone.

## Documentation

- [Development setup](docs/development.md)
- [API reference](docs/api.md)
- [Architecture](docs/architecture.md)
- [Offline-first behavior](docs/offline-first.md)
- [Notifications](docs/notifications.md)
- [Privacy policy](docs/privacy-policy.md) (requires completion before public
  distribution)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

The mobile app and API have additional setup notes in
[apps/mobile/README.md](apps/mobile/README.md) and
[apps/api/README.md](apps/api/README.md).
