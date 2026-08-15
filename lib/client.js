// dsh-plugin-custom-wallpaper — 持久化客户端插件（lib/client.js）
//
// 与根目录 client.js（动态包 code.client 函数体）功能完全一致：
// 主题色 / 背景色 / 壁纸（渐变 · URL · 本地图片）/ 面板不透明度 /
// 磨砂玻璃模糊 / 设置持久化（localStorage）。
//
// 区别：本文件是 DSH profile 持久插件的客户端 bundle——
// 通过 window.__ModuleLoader__.load 注册工厂，React 经 require("react")
// 获得，主题与插槽服务经 Cordis inject 声明（ctx.get 兜底检查）。
//
// 服务依赖：theme（overrideTokens / getTheme）、slots（inject / register），
// 由 shell 自带组合中的 dsh-client-ui-theme / dsh-client-ui-slots 提供。

window.__ModuleLoader__.load({
  id: "dsh-plugin-custom-wallpaper",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    const React = require("react");

const PLUGIN_ID = "dsh-plugin-custom-wallpaper"
const SOURCE = 'custom-appearance'
const STORAGE_KEY = 'dsh.custom-appearance.v1'
const MAX_DIM = 2560
const MAX_RAW = 1200000

const PRESETS = [
  { id: 'none', label: '无', value: '' },
  { id: 'dusk', label: '暮色', value: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { id: 'dawn', label: '晨曦', value: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)' },
  { id: 'ocean', label: '深海', value: 'linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)' },
]

// 持久插件没有动态 runner 的 styles 内置符号：直接管理 <style> 标签，
// 并打上 data-plugin 标记，交给 shell 的样式归属/热更新记账。
function insertStyle(css, key) {
  const tag = document.createElement('style')
  tag.dataset.plugin = PLUGIN_ID
  tag.dataset.pluginCss = key
  tag.textContent = css
  document.head.append(tag)
  return () => { tag.remove() }
}

function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim())
  if (!m) return [15, 17, 21]
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function withAlpha(rgb, alpha) {
  return 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', ' + alpha + ')'
}

function offset(rgb, amt) {
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + amt)))
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])]
}

function readableText(hex) {
  const [r, g, b] = hexToRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5 ? '#0f1115' : '#f7f9fc'
}

function wallpaperValue(w) {
  if (!w) return null
  const t = String(w).trim()
  if (/^(https?:|data:image|blob:|\/|\.\.?\/)/i.test(t)) {
    return 'url("' + t + '") center / cover no-repeat fixed'
  }
  return t
}

function isNonEditable(w) {
  return /^(linear-gradient|radial-gradient|conic-gradient|url\(|data:image)/i.test(w)
}

function buildTokens(s) {
  const hasWall = !!s.wallpaper
  const sliderAlpha = Math.max(0.05, Math.min(1, s.opacity / 100))
  // With a wallpaper the surfaces stay at least 10% see-through so the
  // wallpaper is always visible (frosted glass needs translucency).
  const alpha = hasWall ? Math.min(sliderAlpha, 0.9) : sliderAlpha
  const baseRgb = hexToRgb(s.base)
  const bgBase = hasWall
    ? withAlpha(baseRgb, alpha)
    : 'rgb(' + baseRgb[0] + ', ' + baseRgb[1] + ', ' + baseRgb[2] + ')'
  const text = readableText(s.base)
  const textRgb = hexToRgb(text)
  const blurPx = Math.max(0, Math.min(30, Math.round(s.blur || 0)))
  const blurVal = 'blur(' + blurPx + 'px)'
  const pair = (v) => ({ light: v, dark: v })
  return {
    '--dsw-alias-bg-base': pair(bgBase),
    '--dsw-alias-bg-layer-1': pair(withAlpha(offset(baseRgb, 14), alpha)),
    '--dsw-alias-bg-layer-2': pair(withAlpha(offset(baseRgb, 28), alpha)),
    '--dsw-alias-bg-overlay': pair(withAlpha(offset(baseRgb, 44), alpha)),
    '--dsw-specific-sidebar-fill': pair(withAlpha(offset(baseRgb, -6), alpha)),
    '--dsw-alias-border-l1': pair(withAlpha(textRgb, 0.1)),
    '--dsw-alias-border-l2': pair(withAlpha(textRgb, 0.16)),
    '--dsw-alias-brand-primary': pair(s.accent),
    '--dsw-alias-label-primary': pair(text),
    '--dsw-alias-label-secondary': pair(withAlpha(textRgb, 0.72)),
    '--dsw-mask-blur': pair(blurVal),
  }
}

const CSS = `
.ct-root{display:flex;flex-direction:column;gap:16px;max-width:620px;padding:4px 0 12px}
.ct-card{display:flex;flex-direction:column;gap:14px;padding:16px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.ct-title{font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}
.ct-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}
.ct-error{font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}
.ct-row{display:flex;align-items:center;gap:12px}
.ct-label{flex:0 0 88px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.ct-grow{flex:1;min-width:0}
.ct-color{width:44px;height:32px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;cursor:pointer}
.ct-text{box-sizing:border-box;width:100%;height:32px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;outline:none}
.ct-text:focus{border-color:var(--dsw-alias-brand-primary)}
.ct-range{width:100%;accent-color:var(--dsw-alias-brand-primary)}
.ct-value{flex:0 0 46px;text-align:right;font-size:13px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.ct-presets{display:flex;flex-wrap:wrap;gap:8px}
.ct-preset{height:30px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:12px;cursor:pointer}
.ct-preset:hover{border-color:var(--dsw-alias-brand-primary)}
.ct-preset[data-active=true]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-overlay)}
.ct-preview{height:72px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px}
.ct-switch{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--dsw-alias-label-primary);cursor:pointer}
.ct-btn{display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 16px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:13px;cursor:pointer}
.ct-btn:hover{background:var(--dsw-alias-bg-overlay)}
.ct-local{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
`

// ---- plugin-level state: survives settings open/close and page reload ----
const store = {
  accent: '#3964fe',
  base: '#f7f8fa',
  wallpaper: '',
  opacity: 100,
  blur: 10,
  enabled: true,
}

let themeService = null
let disposeOverride = null
let disposeWallpaperStyle = null

function defaultsFor(theme) {
  const isDark = theme.getTheme().active.colorScheme === 'dark'
  return { accent: '#3964fe', base: isDark ? '#151517' : '#f7f8fa', wallpaper: '', opacity: 100, blur: 10, enabled: true }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      accent: store.accent,
      base: store.base,
      wallpaper: store.wallpaper,
      opacity: store.opacity,
      blur: store.blur,
      enabled: store.enabled,
    }))
    return true
  } catch (err) {
    console.log('appearance persist failed', String(err && err.message || err))
    return false
  }
}

function loadPersisted() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const saved = JSON.parse(raw)
    if (typeof saved !== 'object' || saved === null) return false
    if (typeof saved.accent === 'string' && /^#[0-9a-f]{6}$/i.test(saved.accent)) store.accent = saved.accent
    if (typeof saved.base === 'string' && /^#[0-9a-f]{6}$/i.test(saved.base)) store.base = saved.base
    if (typeof saved.wallpaper === 'string') store.wallpaper = saved.wallpaper
    if (typeof saved.opacity === 'number') store.opacity = Math.max(20, Math.min(100, saved.opacity))
    if (typeof saved.blur === 'number') store.blur = Math.max(0, Math.min(30, saved.blur))
    if (typeof saved.enabled === 'boolean') store.enabled = saved.enabled
    return true
  } catch (err) {
    return false
  }
}

// The wallpaper lives on a fixed full-viewport layer behind the app. The blur
// is applied to THAT layer with a slight scale-up to hide the soft edges —
// backdrop-filter on the app surfaces themselves would turn them into
// containing blocks for the shell's fixed-positioned dialogs and break the
// settings modal layout.
function wallpaperCss(w, blurPx) {
  const wall = wallpaperValue(w)
  if (!wall) return ''
  let css = 'body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:' + wall + ';background-size:cover;background-position:center;background-repeat:no-repeat'
  if (blurPx > 0) {
    css += ';filter:blur(' + blurPx + 'px);transform:scale(' + (1 + blurPx / 250) + ')'
  }
  return css + '}'
}

function applyWallpaperStyle() {
  if (disposeWallpaperStyle) {
    disposeWallpaperStyle()
    disposeWallpaperStyle = null
  }
  const blurPx = Math.max(0, Math.min(30, Math.round(store.blur || 0)))
  const css = wallpaperCss(store.wallpaper, blurPx)
  if (css) disposeWallpaperStyle = insertStyle(css, 'wallpaper')
}

function applyTokens() {
  if (disposeOverride) {
    disposeOverride()
    disposeOverride = null
  }
  if (themeService !== null && store.enabled) {
    disposeOverride = themeService.overrideTokens(SOURCE, buildTokens(store))
    applyWallpaperStyle()
  } else if (disposeWallpaperStyle) {
    disposeWallpaperStyle()
    disposeWallpaperStyle = null
  }
  persist()
}

function downscaleImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const mime = (dataUrl.match(/^data:([^;,]+)/) || [])[1] || ''
    if (!/^image\/(png|jpeg|jpg|webp|bmp)$/.test(mime) || dataUrl.length <= MAX_RAW) {
      resolve(dataUrl)
      return
    }
    let img
    try {
      img = new Image()
    } catch (err) {
      resolve(dataUrl)
      return
    }
    img.onload = () => {
      try {
        let w = img.naturalWidth || img.width
        let h = img.naturalHeight || img.height
        if (w <= MAX_DIM && h <= MAX_DIM) {
          resolve(dataUrl)
          return
        }
        const scale = Math.min(1, MAX_DIM / Math.max(w, h))
        w = Math.max(1, Math.round(w * scale))
        h = Math.max(1, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx2d = canvas.getContext('2d')
        if (!ctx2d) {
          resolve(dataUrl)
          return
        }
        ctx2d.drawImage(img, 0, 0, w, h)
        resolve(mime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85))
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}

function CustomizerPanel(props) {
  const theme = props.theme
  const [state, setState] = React.useState({ ...store })
  const [error, setError] = React.useState('')
  const [processing, setProcessing] = React.useState(false)

  const h = React.createElement

  const update = (patch) => {
    const next = Object.assign({}, state, patch)
    setState(next)
    Object.assign(store, next)
    applyTokens()
  }

  const alpha = Math.max(0.05, Math.min(1, state.opacity / 100))
  const wall = wallpaperValue(state.wallpaper)
  const previewBg = wall ? wall + ', ' + withAlpha(hexToRgb(state.base), alpha) : withAlpha(hexToRgb(state.base), alpha)
  const isLocalImage = /^data:image/i.test(state.wallpaper)

  const colorField = (label, value, onChange) =>
    h('div', { className: 'ct-row' },
      h('span', { className: 'ct-label' }, label),
      h('div', { className: 'ct-grow' },
        h('input', { type: 'text', className: 'ct-text', value: value, onChange: (e) => onChange(e.target.value) }),
      ),
      h('input', { type: 'color', className: 'ct-color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000', onChange: (e) => onChange(e.target.value) }),
    )

  const handleFile = (e) => {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (!/^image\//.test(file.type)) {
      setError('请选择图片文件（png / jpg / webp / gif / svg 等）')
      return
    }
    setProcessing(true)
    setError('')
    try {
      const reader = new FileReader()
      reader.onload = () => {
        downscaleImage(reader.result).then((url) => {
          setProcessing(false)
          update({ wallpaper: url })
        }).catch((err) => {
          setProcessing(false)
          setError('图片处理失败：' + String(err && err.message || err))
        })
      }
      reader.onerror = () => {
        setProcessing(false)
        setError('读取本地图片失败')
      }
      reader.readAsDataURL(file)
    } catch (err) {
      setProcessing(false)
      setError('当前环境不支持本地文件读取')
    }
  }

  const reset = () => {
    setError('')
    update(defaultsFor(theme))
  }

  return h('div', { className: 'ct-root' },
    h('div', { className: 'ct-card' },
      h('label', { className: 'ct-switch' },
        h('input', { type: 'checkbox', checked: state.enabled, onChange: (e) => update({ enabled: e.target.checked }) }),
        '启用外观定制（实时生效）',
      ),
      h('div', { className: 'ct-hint' }, '所有设置会自动保存，关闭设置或刷新页面后仍然保留。'),
    ),

    h('div', { className: 'ct-card' },
      h('div', { className: 'ct-title' }, '主题色'),
      colorField('强调色', state.accent, (v) => update({ accent: v })),
      colorField('背景色', state.base, (v) => update({ base: v })),
    ),

    h('div', { className: 'ct-card' },
      h('div', { className: 'ct-title' }, '不透明度与磨砂玻璃'),
      h('div', { className: 'ct-row' },
        h('span', { className: 'ct-label' }, '面板透明度'),
        h('input', { type: 'range', className: 'ct-range', min: 20, max: 100, step: 1, value: state.opacity, onChange: (e) => update({ opacity: Number(e.target.value) }) }),
        h('span', { className: 'ct-value' }, state.opacity + '%'),
      ),
      h('div', { className: 'ct-row' },
        h('span', { className: 'ct-label' }, '模糊强度'),
        h('input', { type: 'range', className: 'ct-range', min: 0, max: 30, step: 1, value: state.blur, onChange: (e) => update({ blur: Number(e.target.value) }) }),
        h('span', { className: 'ct-value' }, state.blur + 'px'),
      ),
      h('div', { className: 'ct-hint' }, '透明度越低，壁纸透出越明显；模糊强度对壁纸层做磨砂处理。开启壁纸时面板保持最低 10% 透出，壁纸始终可见。'),
    ),

    h('div', { className: 'ct-card' },
      h('div', { className: 'ct-title' }, '壁纸'),
      h('div', { className: 'ct-presets' },
        PRESETS.map((p) =>
          h('button', { key: p.id, className: 'ct-preset', 'data-active': String(state.wallpaper === p.value), onClick: () => { setError(''); update({ wallpaper: p.value }) } }, p.label),
        ),
      ),
      h('div', { className: 'ct-local' },
        h('label', { className: 'ct-btn', style: { cursor: 'pointer' } },
          processing ? '处理中…' : '选择本地图片',
          h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onChange: handleFile }),
        ),
        isLocalImage ? h('span', { className: 'ct-hint' }, '已加载本地图片（大图自动压缩）') : null,
        isLocalImage ? h('button', { className: 'ct-btn', onClick: () => { setError(''); update({ wallpaper: '' }) } }, '清除') : null,
      ),
      h('div', { className: 'ct-row' },
        h('span', { className: 'ct-label' }, '图片 URL'),
        h('div', { className: 'ct-grow' },
          h('input', { type: 'text', className: 'ct-text', placeholder: 'https://…/wallpaper.jpg', value: isNonEditable(state.wallpaper) ? '' : state.wallpaper, onChange: (e) => { setError(''); update({ wallpaper: e.target.value }) } }),
        ),
      ),
      error ? h('div', { className: 'ct-error' }, error) : null,
      h('div', { className: 'ct-preview', style: { background: previewBg } }),
    ),

    h('div', { className: 'ct-row' },
      h('button', { className: 'ct-btn', onClick: reset }, '恢复默认'),
    ),
  )
}

function apply(ctx) {
  const theme = ctx.get('theme')
  const slots = ctx.get('slots')
  if (theme === undefined || slots === undefined) return

  themeService = theme
  ctx.effect(() => insertStyle(CSS, 'panel'), 'custom-appearance styles')
  ctx.effect(() => () => {
    if (disposeOverride) {
      disposeOverride()
      disposeOverride = null
    }
    if (disposeWallpaperStyle) {
      disposeWallpaperStyle()
      disposeWallpaperStyle = null
    }
  }, 'custom-appearance cleanup')

  if (!loadPersisted()) {
    Object.assign(store, defaultsFor(theme))
    persist()
  }
  applyTokens()

  slots.inject('settings.section', () => slots.register(
    { name: 'settings.section', id: 'custom-appearance', order: 5, label: '外观定制' },
    (props) => React.createElement(CustomizerPanel, { theme }),
  ))
}

exports.name = "custom-wallpaper"
exports.inject = ["theme", "slots"]
exports.apply = apply

    return module.exports;
  }
});
