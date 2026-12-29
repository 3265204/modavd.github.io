import { platforms, type Platform } from './platforms'

type BrowserHints = {
  mobile: boolean
  platform: string
  getHighEntropyValues(keys: string[]): Promise<{ architecture?: string; bitness?: string }>
}

// 手机上的浏览器也可能报告 Linux 或 macOS，先排除移动设备。
export async function detectPlatform(): Promise<Platform | undefined> {
  const { userAgent: ua, userAgentData: hints, maxTouchPoints } = navigator as Navigator & { userAgentData?: BrowserHints }
  if (hints?.mobile || /Android|Mobile|iPhone|iPad|CrOS/i.test(ua)) return
  if (/Macintosh/.test(ua) && maxTouchPoints > 1) return

  const os = hints?.platform || (/Macintosh/.test(ua) ? 'macOS' : ua.match(/Windows|Linux/)?.[0])
  const candidates = platforms.filter(platform => platform.os === os)
  if (!candidates.length) return

  // 有些浏览器会把 ARM 也写成 x86_64，优先用浏览器报告的处理器架构。
  const cpu = await hints?.getHighEntropyValues?.(['architecture', 'bitness']).catch(() => undefined)
  let arch: Platform['arch'] | undefined
  if (cpu?.architecture || cpu?.bitness) {
    if (cpu.bitness === '64' && cpu.architecture === 'x86') arch = 'x64'
    if (cpu.bitness === '64' && cpu.architecture === 'arm') arch = 'arm64'
  } else if (/arm64|aarch64/i.test(ua)) {
    arch = 'arm64'
  } else if (/x86_64|amd64|\bx64\b|WOW64/i.test(ua)) {
    arch = 'x64'
  }
  // 架构不确定时可以展示平台进度，但不推荐下载。
  return candidates.find(p => p.arch === arch) ?? candidates.find(p => !p.bundle)
}
