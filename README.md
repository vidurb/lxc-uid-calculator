# LXC UID/GID Mapping Calculator

A simple, statically-generated Next.js website that calculates LXC UID/GID mappings for Proxmox unprivileged containers. This tool helps you generate the necessary `lxc.idmap` configuration lines for custom user and group ID mappings.

## Features

- **Multiple Mappings**: Add multiple container-to-host ID mappings
- **Real-time Calculation**: See the generated configuration as you add mappings
- **Copy to Clipboard**: Easily copy the generated configuration
- **Modern UI**: Built with Next.js, TypeScript, and shadcn/ui components
- **Static Export**: Fully static site deployable to GitHub Pages

## How It Works

Unprivileged LXC containers use ID mappings to translate user and group IDs between the container and the host. By default, container IDs 0-65535 are mapped to host IDs 100000-165535.

When you need to map a specific container ID to a specific host ID (e.g., container UID 1005 → host UID 1005), this calculator generates the necessary `lxc.idmap` lines that split the default range around your custom mapping(s).

## Usage

1. Enter a **Container ID** (the UID/GID inside the container)
2. Enter a **Host ID** (the UID/GID on the host system)
3. Click **Add Mapping** to add it to your list
4. Repeat for additional mappings
5. Copy the generated configuration from the output section

### Example

To map container UID 1005 to host UID 1005:

1. Container ID: `1005`
2. Host ID: `1005`
3. Click "Add Mapping"

The calculator will generate:
```
lxc.idmap = u 0 100000 1005
lxc.idmap = u 1005 1005 1
lxc.idmap = u 1006 101006 64530
lxc.idmap = g 0 100000 1005
lxc.idmap = g 1005 1005 1
lxc.idmap = g 1006 101006 64530
```

## Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
```

## Deployment

This site is configured for deployment to GitHub Pages. The GitHub Actions workflow will automatically build and deploy the site when you push to the `main` branch.

### Manual Deployment

1. Build the static site:
   ```bash
   npm run build
   ```

2. The output will be in the `out/` directory

3. Deploy the `out/` directory to your hosting provider

## Configuration

The site is configured with:
- **Base Path**: `/lxc-uid-calculator` (matches the repository name)
- **Static Export**: Enabled for GitHub Pages compatibility
- **Images**: Unoptimized (required for static export)

## Important Notes

After generating your `lxc.idmap` configuration:

1. Add the configuration lines to your LXC container config file (typically `/etc/pve/lxc/<container-id>.conf`)
2. Add the host IDs to `/etc/subuid` and `/etc/subgid` on the host system:
   ```
   root:1005:1
   ```
3. Restart the container for changes to take effect

## Resources

- [Understanding LXC UID Mappings](https://forum.proxmox.com/threads/understanding-lxc-uid-mappings.101855/)
- [Unprivileged LXC Containers - Proxmox Wiki](https://pve.proxmox.com/wiki/Unprivileged_LXC_containers)
- [Mastering UID/GID Mapping in Proxmox LXC Containers](https://diymediaserver.com/post/mastering-uid-gid-mapping-proxmox-lxc/)

## License

MIT

