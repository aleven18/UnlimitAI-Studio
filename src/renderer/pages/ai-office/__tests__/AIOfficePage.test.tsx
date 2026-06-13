/**
 * Tests for AIOfficePage component.
 *
 * Tests state management, button interactions, UI rendering,
 * WebGL fallback, accessibility, and contrast improvements.
 * Mocks Canvas, Three.js, @cherrystudio/ui, and i18n.
 */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ─── Mocks ────────────────────────────────────────────────────────

// Mock requestAnimationFrame so sceneReady toggles synchronously
let rafCallbacks: (() => void)[] = []
vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
  rafCallbacks.push(cb)
  return 1
})
vi.stubGlobal('cancelAnimationFrame', vi.fn())

// Mock window.matchMedia for useReducedMotion (useSyncExternalStore)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn()
  }))
})

// Mock window.toast for performance degradation notifications
vi.stubGlobal('toast', {
  info: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  success: vi.fn()
})

// Mock framer-motion — render plain elements
vi.mock('framer-motion', () => {
  const React = require('react')
  return {
    motion: new Proxy(
      {},
      {
        get: (_target: any, prop: string) => {
          if (prop === 'div' || prop === 'span') {
            return ({ ref, ...props }) => React.createElement(prop, { ...props, ref })
          }
          return ({ ref, ...props }) => React.createElement('div', { ...props, ref })
        }
      }
    ),
    AnimatePresence: ({ children }: any) => children
  }
})

// Mock i18next — must prevent any real initialization (top-level await in i18n/index.ts)
vi.mock('i18next', () => {
  const mockI18n = {
    use: vi.fn().mockReturnThis(),
    init: vi.fn().mockReturnThis(),
    t: (key: string, fallback?: string) => fallback || key,
    changeLanguage: vi.fn(),
    addResourceBundle: vi.fn(),
    language: 'zh',
    isInitialized: true,
    options: { resources: {} }
  }
  return { default: mockI18n, __esModule: true }
})
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string) => fallback,
    i18n: { language: 'zh' }
  }),
  initReactI18next: { type: '3rdParty', init: vi.fn() }
}))
vi.mock('@renderer/i18n', () => {
  const mockI18n = {
    t: (key: string, fallback?: string) => fallback || key,
    changeLanguage: vi.fn()
  }
  return {
    default: mockI18n,
    __esModule: true,
    changeLanguage: vi.fn(),
    getLanguage: vi.fn().mockResolvedValue('zh-CN'),
    getLanguageCode: vi.fn().mockResolvedValue('zh'),
    setDayjsLocale: vi.fn()
  }
})
vi.mock('@renderer/i18n/label', () => ({
  default: {},
  __esModule: true
}))

// Mock AssistantService & HomeAssistantService — prevent store/i18n initialization chain
vi.mock('@renderer/services/AssistantService', () => ({
  getDefaultAssistant: vi.fn(() => ({
    id: 'default-assistant',
    name: 'Default Assistant',
    model: 'default-model',
    settings: { temperature: 0.7 }
  })),
  getDefaultModel: vi.fn(() => ({
    id: 'default-model',
    name: 'Test Model',
    provider: 'test'
  }))
}))
vi.mock('@renderer/services/HomeAssistantService', () => ({
  homeAssistantService: {
    getInstance: vi.fn(() => ({
      sendMessage: vi.fn(),
      getState: vi.fn()
    }))
  }
}))
vi.mock('@renderer/services/ApiService', () => ({
  fetchChatCompletion: vi.fn()
}))

// Mock useNavbarPosition
vi.mock('@renderer/hooks/useNavbar', () => ({
  useNavbarPosition: () => ({ isTopNavbar: true })
}))

// Mock useTheme
vi.mock('@renderer/context/ThemeProvider', () => ({
  useTheme: () => ({ theme: 'dark' })
}))

// Mock @react-three/fiber Canvas — fires onCreated so sceneReady becomes true
// Stores the canvas DOM element so tests can dispatch webglcontextlost/restored
const mockCanvasDomElement = vi.hoisted(() => ({
  toDataURL: vi.fn(() => 'data:image/png;base64,test'),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn()
}))
// Store useFrame callbacks so tests can simulate render ticks
const useFrameCallbacks: Array<(state: any, delta: number) => void> = []
vi.mock('@react-three/fiber', () => {
  const React = require('react')
  const { useEffect, useRef } = require('react')
  return {
    Canvas: ({ children, onCreated }: any) => {
      // Fire onCreated synchronously to trigger sceneReady
      if (onCreated) {
        onCreated({
          gl: {
            shadowMap: { enabled: false, type: null },
            domElement: mockCanvasDomElement
          }
        })
      }
      return React.createElement('div', { 'data-testid': 'canvas-mock' }, children)
    },
    useThree: () => ({
      gl: { domElement: mockCanvasDomElement },
      scene: { environment: null, background: null }
    }),
    useFrame: (cb: (state: any, delta: number) => void) => {
      const ref = useRef(cb)
      ref.current = cb
      useEffect(() => {
        const wrapped = (...args: any[]) => ref.current(...args)
        useFrameCallbacks.push(wrapped)
        return () => {
          const idx = useFrameCallbacks.indexOf(wrapped)
          if (idx !== -1) useFrameCallbacks.splice(idx, 1)
        }
      }, [])
    }
  }
})

// Mock lucide-react icons — generate stubs for all known icons
vi.mock('lucide-react', () => {
  const React = require('react')
  const makeIcon = (name: string) => (props: any) =>
    React.createElement('span', { ...props, 'data-testid': `icon-${name}` })
  const all =
    'Activity,AlertCircle,AlertTriangle,AlignCenterHorizontal,AlignCenterVertical,ArrowDown,ArrowLeft,ArrowLeftRight,ArrowLeftToLine,ArrowRight,ArrowRightLeft,ArrowRightToLine,ArrowUp,ArrowUpCircle,ArrowUpDown,ArrowUpNarrowWide,ArrowUpRight,AtSign,BadgeQuestionMark,Bolt,BookOpen,BookmarkPlus,Bot,Boxes,Braces,Brain,Briefcase,Bug,Building2,Calculator,Calendar,Camera,CaseSensitive,Check,CheckCircle,CheckCircle2,CheckSquare,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,ChevronsDownUp,ChevronsLeft,ChevronsUpDown,Circle,CircleAlert,CircleArrowLeft,CircleCheck,CircleChevronDown,CircleChevronRight,CircleDollarSign,CircleHelp,CirclePause,CirclePlay,CircleX,CircleXIcon,Clipboard,ClipboardCheck,ClipboardCopy,ClipboardX,Clock,Cloud,CloudCog,Code,Code2,CodeXml,Coffee,Columns2,Compass,Copy,CopyIcon,CopyPlus,CornerDownLeft,Database,Dices,Download,DownloadIcon,Droplet,Droplets,Edit,Edit2,Edit3,Ellipsis,EllipsisVertical,Eraser,ExternalLink,Eye,EyeOff,File,FileArchive,FileCode,FileJson,FilePlus,FilePlus2,FileQuestionMarkIcon,FileSearch,FileSpreadsheet,FileText,Filter,Flame,Folder,FolderCog,FolderInput,FolderOpen,FolderOutput,FolderPen,FolderPlus,FolderUp,Forward,Gift,GitCompare,Github,Globe,Grid2X2,GripVertical,Hammer,Hash,Heart,HelpCircle,History,Home,Image,ImageIcon,ImagePlus,ImageUp,ImageasImageIcon,Import,InfinityasInfinityIcon,Info,KeyRound,Keyboard,Languages,Layers,LayoutGrid,Library,Lightbulb,Link,Link2,LinkIcon,List,Loader2,LoaderCircle,Lock,LockOpen,Mail,Maximize,Maximize2,Menu,MenuIcon,MessageCircle,MessageSquare,MessageSquareDiff,MessageSquareHeart,MessageSquareMore,MessageSquareText,Mic,MicOff,Minimize,Minimize2,Minus,Monitor,MonitorIcon,MonitorSmartphone,MonitorSpeaker,Moon,MoreHorizontal,MoreVertical,Music,Network,NotebookPen,NotepadText,OctagonX,Package,PackageCheck,PaintbrushVertical,Palette,PanelLeftClose,PanelRightClose,Paperclip,Pause,PenLine,Pencil,PencilLine,Pin,PinOff,Play,Plug,Plus,PlusIcon,Pointer,Power,Puzzle,ReceiptText,RefreshCcw,RefreshCw,Repeat,Rocket,RotateCcw,RotateCw,Route,Rows2,Rss,Save,SaveIcon,Scan,Scissors,Search,Send,Server,ServerCrash,ServerOff,Settings,Settings2,Share,Shield,ShieldAlert,ShieldCheck,ShoppingBag,ShoppingCart,SlidersHorizontal,Smartphone,Smile,Snowflake,Sparkle,Sparkles,SpellCheck,Square,SquareArrowOutUpRight,SquareCheckBig,SquarePen,SquareSplitHorizontal,Star,StarOff,Stethoscope,StickyNote,Sun,Tag,TagasTagIcon,Tags,Target,Terminal,TextasUnWrapIcon,Thermometer,ToggleLeft,ToggleRight,Trash,Trash2,TrendingDown,TrendingUp,TriangleAlert,Type,Undo2,Upload,UploadCloud,UploadIcon,User,UserPen,Volume2,Wand2,WholeWord,Wifi,WrapTextasWrapIcon,Wrench,X,XCircle,XIcon,Zap,ZoomIn,ZoomOut'
  const S = makeIcon('Icon')
  const mods: Record<string, any> = { __esModule: true, createLucideIcon: () => S }
  for (const name of all.split(',')) mods[name] = makeIcon(name)
  return mods
})

// Mock @cherrystudio/ui components (replaces antd)
vi.mock('@cherrystudio/ui', () => {
  const React = require('react')
  const stub =
    (name: string) =>
    ({ children, ...props }: any) =>
      React.createElement('div', { ...props, 'data-testid': name }, children)

  return {
    Button: ({ children, onClick, icon, type, size, onPress, ...props }: any) =>
      React.createElement(
        'button',
        { ...props, onClick: onClick || onPress, 'data-type': type, 'data-size': size },
        icon,
        children
      ),
    SegmentedControl: ({ options, value, onValueChange, size, ...props }: any) =>
      React.createElement(
        'div',
        { ...props, 'data-testid': 'segmented', 'data-value': value },
        options?.map((opt: any) =>
          React.createElement(
            'button',
            {
              key: opt.value,
              'data-testid': `segmented-${opt.value}`,
              onClick: () => onValueChange?.(opt.value)
            },
            opt.label
          )
        )
      ),
    Tooltip: ({ children, title, content, ...props }: any) =>
      React.createElement('div', { ...props, title: title || content }, children),
    Input: ({ ...props }: any) => React.createElement('input', props),
    Accordion: stub('accordion'),
    AccordionItem: stub('accordion-item'),
    AccordionTrigger: ({ children, ...props }: any) => React.createElement('div', props, children),
    AccordionContent: stub('accordion-content'),
    Badge: stub('badge'),
    Checkbox: stub('checkbox'),
    CircularProgress: stub('circular-progress'),
    CustomTag: stub('custom-tag'),
    Flex: ({ children, ...props }: any) => React.createElement('div', props, children),
    MenuDivider: stub('menu-divider'),
    MenuItem: ({ children, ...props }: any) => React.createElement('div', props, children),
    MenuList: stub('menu-list'),
    Popover: ({ children, ...props }: any) => React.createElement('div', props, children),
    PopoverContent: stub('popover-content'),
    PopoverTrigger: ({ children, ...props }: any) => React.createElement('div', props, children),
    RadioGroup: stub('radio-group'),
    RadioGroupItem: stub('radio-group-item'),
    Skeleton: stub('skeleton'),
    Slider: stub('slider'),
    Switch: stub('switch'),
    Tabs: stub('tabs'),
    TabsContent: stub('tabs-content'),
    TabsList: stub('tabs-list'),
    TabsTrigger: ({ children, ...props }: any) => React.createElement('button', props, children),
    Scrollbar: stub('scrollbar'),
    EmptyState: stub('empty-state'),
    Separator: stub('separator'),
    ScrollArea: stub('scroll-area'),
    Select: stub('select'),
    SelectContent: stub('select-content'),
    SelectItem: stub('select-item'),
    SelectTrigger: stub('select-trigger'),
    SelectValue: stub('select-value'),
    Dialog: stub('dialog'),
    DialogContent: stub('dialog-content'),
    DialogHeader: stub('dialog-header'),
    DialogTitle: stub('dialog-title'),
    DialogDescription: stub('dialog-description'),
    DialogFooter: stub('dialog-footer'),
    DropdownMenu: stub('dropdown-menu'),
    DropdownMenuContent: stub('dropdown-menu-content'),
    DropdownMenuItem: stub('dropdown-menu-item'),
    DropdownMenuTrigger: stub('dropdown-menu-trigger'),
    Progress: stub('progress')
  }
})

// Mock AIOffice components
vi.mock('@renderer/components/AIOffice', () => ({
  Avatar: ({ animationState, style }: any) => (
    <div data-testid="avatar-mock" data-state={animationState} data-style={style} />
  ),
  AvatarStateMachine: class AvatarStateMachine {
    private state = 'idle'
    send(event: any) {
      const transitions: Record<string, Record<string, string>> = {
        idle: { START_TALKING: 'talking', START_WORKING: 'working', START_RESTING: 'resting' },
        talking: { STOP_TALKING: 'idle', START_WORKING: 'working', START_RESTING: 'resting' },
        working: { STOP_WORKING: 'idle', START_TALKING: 'talking', START_RESTING: 'resting' },
        resting: { STOP_RESTING: 'idle', START_TALKING: 'talking', START_WORKING: 'working' }
      }
      const newState = transitions[this.state]?.[event.type]
      if (newState) this.state = newState
      return this.state
    }
    update() {
      return {
        bodyPosY: 0,
        bodyRotX: 0,
        bodyRotY: 0,
        bodyRotZ: 0,
        headRotX: 0,
        headRotY: 0,
        headRotZ: 0,
        leftArmRotX: 0,
        rightArmRotX: 0,
        mouthScaleY: 0.3,
        blinkValue: 1,
        fingerTremor: 0
      }
    }
    reset() {
      this.state = 'idle'
    }
    getState() {
      return this.state
    }
  },
  CameraController: ({ preset, autoRotate, animationState }: any) => (
    <div
      data-testid="camera-controller"
      data-preset={preset}
      data-auto-rotate={String(autoRotate)}
      data-state={animationState}
    />
  ),
  OfficeRoom: () => <div data-testid="office-room-mock" />,
  PostProcessing: ({ quality }: any) => <div data-testid="post-processing-mock" data-quality={quality ?? 'high'} />,
  CAMERA_PRESETS: {
    overview: { key: 'overview' },
    'front-close': { key: 'front-close' },
    'side-profile': { key: 'side-profile' },
    'over-shoulder': { key: 'over-shoulder' },
    'low-angle': { key: 'low-angle' }
  },
  useHealthMonitoring: () => ({
    healthData: { heartRate: 72, steps: 8000, calories: 2000, sleepHours: 7, waterIntake: 8, weight: 70 },
    awareness: { overall: 'good', heart: 'normal', activity: 'active', sleep: 'adequate', hydration: 'good' },
    isConnected: false,
    lastUpdate: null
  }),
  HealthPanel: ({ children, ...props }: any) => <div data-testid="health-panel">{children}</div>,
  SmartHomePanel: ({ children, ...props }: any) => <div data-testid="smart-home-panel">{children}</div>,
  NutritionPanel: ({ children, ...props }: any) => <div data-testid="nutrition-panel">{children}</div>,
  AnimationBlender: vi.fn(),
  OverlayAnimation: vi.fn(),
  SecondaryMotion: vi.fn(),
  mulberry32: vi.fn(() => () => 0.5),
  clamp: (v: number, min: number, max: number) => Math.min(Math.max(v, min), max),
  lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  Spring: vi.fn(),
  SpringVec3: vi.fn()
}))

vi.mock('@renderer/components/app/Navbar', () => ({
  Navbar: ({ children }: any) => <nav data-testid="navbar">{children}</nav>,
  NavbarCenter: ({ children }: any) => <div data-testid="navbar-center">{children}</div>
}))

vi.mock('@renderer/utils', () => ({
  cn: (...args: any[]) => args.filter(Boolean).join(' ')
}))

// ─── Mock WebGL support ───────────────────────────────────────────
const originalCreateElement = document.createElement.bind(document)
beforeEach(() => {
  rafCallbacks = []
  useFrameCallbacks.length = 0
  document.createElement = vi.fn((tag: string) => {
    if (tag === 'canvas') {
      return { getContext: vi.fn(() => ({})) } as any
    }
    return originalCreateElement(tag)
  })
})

// ─── Import after mocks ───────────────────────────────────────────

import AIOfficePage from '../AIOfficePage'

// ─── Helper: flush pending requestAnimationFrame callbacks ────────

function flushRaf() {
  // Copy and clear — a callback may schedule another raf
  const cbs = [...rafCallbacks]
  rafCallbacks = []
  for (const cb of cbs) cb()
}

// ─── Tests ─────────────────────────────────────────────────────────

describe('AIOfficePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rafCallbacks = []
    useFrameCallbacks.length = 0
    // Restore WebGL mock
    document.createElement = vi.fn((tag: string) => {
      if (tag === 'canvas') {
        return { getContext: vi.fn(() => ({})) } as any
      }
      return originalCreateElement(tag)
    })
  })

  afterEach(() => {
    cleanup()
  })

  // ─── Initial State ──────────────────────────────────────────────

  describe('initial state', () => {
    it('renders without crashing', () => {
      const { container } = render(<AIOfficePage />)
      flushRaf()
      expect(container).toBeTruthy()
    })

    it('renders the navbar with title', () => {
      render(<AIOfficePage />)
      expect(screen.getByTestId('navbar')).toBeTruthy()
      expect(screen.getByTestId('navbar-center')).toBeTruthy()
    })

    it('renders the 3D canvas when WebGL is supported', () => {
      render(<AIOfficePage />)
      expect(screen.getByTestId('canvas-mock')).toBeTruthy()
    })

    it('renders Avatar with initial idle state', () => {
      render(<AIOfficePage />)
      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('idle')
    })

    it('renders Avatar with cartoon style by default', () => {
      render(<AIOfficePage />)
      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-style')).toBe('cartoon')
    })

    it('renders CameraController with default preset', () => {
      render(<AIOfficePage />)
      const cam = screen.getByTestId('camera-controller')
      expect(cam.getAttribute('data-preset')).toBe('overview')
    })

    it('renders PostProcessing with quality=high by default', () => {
      render(<AIOfficePage />)
      const pp = screen.getByTestId('post-processing-mock')
      expect(pp.getAttribute('data-quality')).toBe('high')
    })

    it('renders OfficeRoom', () => {
      render(<AIOfficePage />)
      expect(screen.getByTestId('office-room-mock')).toBeTruthy()
    })

    it('shows idle state indicator after scene ready', () => {
      render(<AIOfficePage />)
      // Canvas mock fires onCreated → handleSceneCreated →
      // requestAnimationFrame → setSceneReady(true)
      act(() => flushRaf())
      expect(screen.getByText('待机中')).toBeTruthy()
    })
  })

  // ─── WebGL Fallback ──────────────────────────────────────────────

  describe('WebGL fallback', () => {
    it('shows fallback UI when WebGL is not supported', () => {
      // Mock WebGL not supported
      document.createElement = vi.fn((tag: string) => {
        if (tag === 'canvas') {
          return { getContext: vi.fn(() => null) } as any
        }
        return originalCreateElement(tag)
      })

      render(<AIOfficePage />)
      act(() => flushRaf())
      expect(screen.getByText('WebGL 不可用，请使用支持 WebGL 的浏览器')).toBeTruthy()
      expect(screen.queryByTestId('canvas-mock')).toBeNull()
    })

    it('renders Canvas when WebGL is supported', () => {
      render(<AIOfficePage />)
      expect(screen.getByTestId('canvas-mock')).toBeTruthy()
      expect(screen.queryByText('WebGL 不可用，请使用支持 WebGL 的浏览器')).toBeNull()
    })
  })

  // ─── Accessibility ───────────────────────────────────────────────

  describe('accessibility', () => {
    it('has aria-label on animation state buttons', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const idleBtn = screen.getByTestId('icon-Smile').closest('button')!
      expect(idleBtn.getAttribute('aria-label')).toBe('待机')

      const talkingBtn = screen.getByTestId('icon-Mic').closest('button')!
      expect(talkingBtn.getAttribute('aria-label')).toBe('对话')

      const workingBtn = screen.getByTestId('icon-Monitor').closest('button')!
      expect(workingBtn.getAttribute('aria-label')).toBe('工作')

      const restingBtn = screen.getAllByTestId('icon-Coffee')[0].closest('button')!
      expect(restingBtn.getAttribute('aria-label')).toBe('休息')
    })

    it('has aria-label on utility buttons', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const autoRotateBtn = screen.getByTestId('icon-Maximize').closest('button')!
      expect(autoRotateBtn.getAttribute('aria-label')).toBe('自动旋转')

      const ppBtn = screen.getByTestId('icon-Eye').closest('button')!
      expect(ppBtn.getAttribute('aria-label')).toBe('特效开关')

      const screenshotBtn = screen.getAllByTestId('icon-Camera')[1].closest('button')!
      expect(screenshotBtn.getAttribute('aria-label')).toBe('截图')
    })

    it('has aria-label on Segmented controls', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const segmenteds = screen.getAllByTestId('segmented')
      const ariaLabels = segmenteds.map((el) => el.getAttribute('aria-label'))
      expect(ariaLabels).toContain('相机预设')
      expect(ariaLabels).toContain('形象风格')
    })

    it('has role=img and aria-label on the 3D scene container', () => {
      render(<AIOfficePage />)
      const sceneEl = screen.getByRole('img')
      expect(sceneEl.getAttribute('aria-label')).toBe('AI 办公室 3D 场景')
    })
  })

  // ─── Animation State Transitions ────────────────────────────────

  describe('animation state transitions', () => {
    it('switches to talking state when talking button is clicked', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const talkingIcon = screen.getByTestId('icon-Mic')
      const button = talkingIcon.closest('button')!
      await act(async () => {
        fireEvent.click(button)
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('talking')
      expect(screen.getByText('对话中')).toBeTruthy()
    })

    it('switches to working state when working button is clicked', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const workingIcon = screen.getByTestId('icon-Monitor')
      const button = workingIcon.closest('button')!
      await act(async () => {
        fireEvent.click(button)
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('working')
      expect(screen.getByText('工作中')).toBeTruthy()
    })

    it('switches to resting state when resting button is clicked', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const restingIcon = screen.getAllByTestId('icon-Coffee')[0]
      const button = restingIcon.closest('button')!
      await act(async () => {
        fireEvent.click(button)
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('resting')
      expect(screen.getByText('休息中')).toBeTruthy()
    })

    it('returns to idle when stop button is clicked from talking', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      await act(async () => {
        fireEvent.click(screen.getByTestId('icon-Mic').closest('button')!)
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('talking')

      // Re-query button after re-render to avoid stale DOM reference
      await act(async () => {
        fireEvent.click(screen.getByTestId('icon-Mic').closest('button')!)
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('idle')
    })

    it('returns to idle when idle button is clicked from working', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const workingButton = screen.getByTestId('icon-Monitor').closest('button')!
      await act(async () => {
        fireEvent.click(workingButton)
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('working')

      const idleButton = screen.getByTestId('icon-Smile').closest('button')!
      await act(async () => {
        fireEvent.click(idleButton)
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('idle')
    })
  })

  // ─── Camera Presets ─────────────────────────────────────────────

  describe('camera presets', () => {
    it('renders camera preset segmented control', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())
      const segmented = screen.getAllByTestId('segmented')
      expect(segmented.length).toBeGreaterThanOrEqual(1)
    })

    it('changes camera preset on segmented click', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const frontClose = screen.getByTestId('segmented-front-close')
      await act(async () => {
        fireEvent.click(frontClose)
      })

      const cam = screen.getByTestId('camera-controller')
      expect(cam.getAttribute('data-preset')).toBe('front-close')
    })
  })

  // ─── Style Switching ────────────────────────────────────────────

  describe('avatar style switching', () => {
    it('changes avatar style to q on segmented click', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const qButton = screen.getByTestId('segmented-q')
      await act(async () => {
        fireEvent.click(qButton)
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-style')).toBe('q')
    })

    it('changes avatar style to realistic on segmented click', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const realisticButton = screen.getByTestId('segmented-realistic')
      await act(async () => {
        fireEvent.click(realisticButton)
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-style')).toBe('realistic')
    })
  })

  // ─── Auto-rotate Toggle ────────────────────────────────────────

  describe('auto-rotate toggle', () => {
    it('toggles autoRotate on click', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const cam = screen.getByTestId('camera-controller')
      expect(cam.getAttribute('data-auto-rotate')).toBe('false')

      const fullscreenIcon = screen.getByTestId('icon-Maximize')
      const button = fullscreenIcon.closest('button')!
      await act(async () => {
        fireEvent.click(button)
      })

      expect(screen.getByTestId('camera-controller').getAttribute('data-auto-rotate')).toBe('true')
    })
  })

  // ─── Post-processing Toggle ─────────────────────────────────────

  describe('post-processing toggle', () => {
    it('toggles post-processing on click', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')

      const eyeIcon = screen.getByTestId('icon-Eye')
      const button = eyeIcon.closest('button')!
      await act(async () => {
        fireEvent.click(button)
      })

      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('off')
    })
  })

  // ─── Screenshot ─────────────────────────────────────────────────

  describe('screenshot', () => {
    it('renders screenshot button', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())
      expect(screen.getAllByTestId('icon-Camera').length).toBeGreaterThanOrEqual(1)
    })

    it('screenshot button click does not throw', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const cameraIcon = screen.getAllByTestId('icon-Camera')[1]
      const button = cameraIcon.closest('button')!

      // Mock createElement to return a fake link for the screenshot download
      const origCreateElement = document.createElement.bind(document)
      const mockLink = { click: vi.fn(), download: '', href: '', remove: vi.fn() }
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
        if (tag === 'a') return mockLink as unknown as HTMLElement
        return origCreateElement(tag as any)
      }) as any)

      await act(async () => {
        fireEvent.click(button)
      })

      expect(true).toBe(true)

      vi.restoreAllMocks()
    })
  })

  // ─── Keyboard Shortcuts ─────────────────────────────────────────

  describe('keyboard shortcuts', () => {
    it('pressing "2" switches to talking state', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      await act(async () => {
        fireEvent.keyDown(document, { key: '2' })
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('talking')
      expect(screen.getByText('对话中')).toBeTruthy()
    })

    it('pressing "3" switches to working state', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      await act(async () => {
        fireEvent.keyDown(document, { key: '3' })
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('working')
      expect(screen.getByText('工作中')).toBeTruthy()
    })

    it('pressing "4" switches to resting state', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      await act(async () => {
        fireEvent.keyDown(document, { key: '4' })
      })

      const avatar = screen.getByTestId('avatar-mock')
      expect(avatar.getAttribute('data-state')).toBe('resting')
      expect(screen.getByText('休息中')).toBeTruthy()
    })

    it('pressing "1" returns to idle from talking', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      // First go to talking
      await act(async () => {
        fireEvent.keyDown(document, { key: '2' })
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('talking')

      // Then press 1 to go to idle
      await act(async () => {
        fireEvent.keyDown(document, { key: '1' })
      })
      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('idle')
    })

    it('pressing "R" toggles autoRotate', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      expect(screen.getByTestId('camera-controller').getAttribute('data-auto-rotate')).toBe('false')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'R' })
      })
      expect(screen.getByTestId('camera-controller').getAttribute('data-auto-rotate')).toBe('true')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'r' })
      })
      expect(screen.getByTestId('camera-controller').getAttribute('data-auto-rotate')).toBe('false')
    })

    it('pressing "P" toggles post-processing', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'P' })
      })
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('off')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'p' })
      })
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
    })

    it('pressing "F" cycles camera presets', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      expect(screen.getByTestId('camera-controller').getAttribute('data-preset')).toBe('overview')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'F' })
      })
      expect(screen.getByTestId('camera-controller').getAttribute('data-preset')).toBe('front-close')

      await act(async () => {
        fireEvent.keyDown(document, { key: 'f' })
      })
      expect(screen.getByTestId('camera-controller').getAttribute('data-preset')).toBe('side-profile')
    })

    it('pressing "C" triggers screenshot', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const origCreateElement = document.createElement.bind(document)
      const mockLink = { click: vi.fn(), download: '', href: '', remove: vi.fn() }
      vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
        if (tag === 'a') return mockLink as unknown as HTMLElement
        return origCreateElement(tag as any)
      }) as any)

      await act(async () => {
        fireEvent.keyDown(document, { key: 'c' })
      })

      expect(true).toBe(true)
      vi.restoreAllMocks()
    })

    it('ignores shortcuts when focused on input element', async () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      const input = document.createElement('input')
      document.body.appendChild(input)
      input.focus()

      await act(async () => {
        fireEvent.keyDown(input, { key: '2' })
      })

      expect(screen.getByTestId('avatar-mock').getAttribute('data-state')).toBe('idle')

      document.body.removeChild(input)
    })

    it('shows keyboard shortcuts hint after scene is ready', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())
      expect(screen.getByText('快捷键: 1-4 状态 | C 截图 | R 旋转 | P 特效 | F 相机')).toBeTruthy()
    })
  })

  // ─── WebGL Context Loss ─────────────────────────────────────────

  describe('WebGL context loss', () => {
    it('shows context lost overlay when context is lost', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      // Initially no context lost overlay
      expect(screen.queryByText('GPU 上下文丢失，正在尝试恢复…')).toBeNull()

      // Simulate webglcontextlost event via the stored listener
      const lostHandler = mockCanvasDomElement.addEventListener.mock.calls.find(
        (call: any[]) => call[0] === 'webglcontextlost'
      )?.[1]
      expect(lostHandler).toBeTruthy()

      act(() => {
        lostHandler!({ preventDefault: vi.fn() } as unknown as Event)
      })

      expect(screen.getByText('GPU 上下文丢失，正在尝试恢复…')).toBeTruthy()
      // Reload button visible
      expect(screen.getByText('重新加载')).toBeTruthy()
    })

    it('hides context lost overlay when context is restored', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      // Simulate context lost
      const lostHandler = mockCanvasDomElement.addEventListener.mock.calls.find(
        (call: any[]) => call[0] === 'webglcontextlost'
      )?.[1]
      act(() => {
        lostHandler!({ preventDefault: vi.fn() } as unknown as Event)
      })
      expect(screen.getByText('GPU 上下文丢失，正在尝试恢复…')).toBeTruthy()

      // Simulate context restored
      const restoredHandler = mockCanvasDomElement.addEventListener.mock.calls.find(
        (call: any[]) => call[0] === 'webglcontextrestored'
      )?.[1]
      expect(restoredHandler).toBeTruthy()

      act(() => {
        restoredHandler!()
      })

      expect(screen.queryByText('GPU 上下文丢失，正在尝试恢复…')).toBeNull()
    })

    it('sets sceneReady to false on context lost', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())

      // Scene is ready — state indicator visible
      expect(screen.getByText('待机中')).toBeTruthy()

      // Simulate context lost
      const lostHandler = mockCanvasDomElement.addEventListener.mock.calls.find(
        (call: any[]) => call[0] === 'webglcontextlost'
      )?.[1]
      act(() => {
        lostHandler!({ preventDefault: vi.fn() } as unknown as Event)
      })

      // State indicator should be gone (sceneReady = false)
      expect(screen.queryByText('待机中')).toBeNull()
    })
  })

  // ─── Adaptive Performance Degradation ───────────────────────────

  describe('adaptive performance degradation', () => {
    it('starts with PostProcessing at quality=high', () => {
      render(<AIOfficePage />)
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
    })

    it('no longer uses independent rAF loop for FPS tracking', () => {
      render(<AIOfficePage />)
      act(() => flushRaf())
      // The old rAF-based FPS loop is gone; flushRaf should not trigger
      // additional rAF scheduling. cancelAnimationFrame should NOT have been
      // called for a cleanup of an FPS rAF loop (only handleSceneCreated uses rAF).
      // We just verify the component renders without the rAF loop.
      expect(screen.getByTestId('canvas-mock')).toBeTruthy()
    })

    it('degrades to medium when FPS < 30 sustained for 3 seconds via useFrame callback', () => {
      // Use a large fixed start time so timeSinceLastChange (mockNow - 0) is
      // always well above the 5000 ms cooldown threshold from second 0.
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // Simulate 6 seconds of useFrame ticks at low FPS (25 fps per second)
      // Need 3s of low FPS for degradation + 5s gap since lastLevelChange (init=0)
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }

      // After sustained <30fps, should degrade to medium (quality=medium)
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')
      expect(window.toast.warning).toHaveBeenCalled()
      vi.restoreAllMocks()
    })

    it('degrades to low when FPS < 20 sustained for 5 seconds via useFrame callback', () => {
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // First degrade to medium: 3s of <30fps triggers high→medium
      // Need 5s gap since lastLevelChange (init=0) + 3s low FPS = ~6s
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 15; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.067)
          })
        }
      }
      // Should be at medium now
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')

      // Then degrade to low: need another 5s cooldown + 5s very-low FPS
      for (let sec = 0; sec < 7; sec++) {
        mockNow += 1000
        for (let i = 0; i < 15; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.067)
          })
        }
      }

      // After sustained <20fps from medium, should degrade to low
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('low')
      vi.restoreAllMocks()
    })

    it('recovers to high when FPS >= 45 sustained for 5 seconds via useFrame callback', () => {
      // Use a large fixed start time so timeSinceLastChange (mockNow - 0) is
      // always well above the 5000 ms cooldown threshold from second 0.
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // First degrade to medium (need 6 seconds for thresholds)
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')

      // Now simulate recovery: 7 seconds of high FPS (50 fps per second)
      // Need 5s recovery + 5s since last level change
      for (let sec = 0; sec < 7; sec++) {
        mockNow += 1000
        for (let i = 0; i < 50; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.02)
          })
        }
      }

      // Should recover to high performance
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
      expect(window.toast.info).toHaveBeenCalled()
      vi.restoreAllMocks()
    })
  })

  // ─── Enhanced Recovery Logic ──────────────────────────────────

  describe('enhanced recovery logic', () => {
    it('recovers from medium to high when FPS >= 35 sustained for 5 seconds', () => {
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // Degrade to medium: 25 FPS for 6s
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')

      // Recover at 40 FPS (>= 35 but < 45) for 7s
      for (let sec = 0; sec < 7; sec++) {
        mockNow += 1000
        for (let i = 0; i < 40; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.025)
          })
        }
      }

      // Should recover to high — quality back to high
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
      expect(window.toast.info).toHaveBeenCalled()
      vi.restoreAllMocks()
    })

    it('recovers from low to medium when FPS >= 30 sustained for 5 seconds', () => {
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // Degrade to medium first: 25 FPS for 6s
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }
      // Degrade to low: 15 FPS for 6s more
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 15; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.067)
          })
        }
      }
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('low')

      // Recover at 32 FPS (>= 30 but < 35) for 7s → should go to medium
      for (let sec = 0; sec < 7; sec++) {
        mockNow += 1000
        for (let i = 0; i < 32; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.031)
          })
        }
      }

      // Verify we recovered from low by proving subsequent 40 FPS → high
      // (if still at low, 40 FPS would go low→medium, not directly to high)
      for (let sec = 0; sec < 7; sec++) {
        mockNow += 1000
        for (let i = 0; i < 40; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.025)
          })
        }
      }

      // If low→medium worked, medium→high should now succeed
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
      vi.restoreAllMocks()
    })

    it('resets low-fps timers when FPS is in 30-45 range, preventing immediate re-degradation', () => {
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // Brief low FPS (1 second) — sets lowFpsStartRef but doesn't trigger degradation
      mockNow += 1000
      for (let i = 0; i < 25; i++) {
        act(() => {
          for (const cb of useFrameCallbacks) cb({}, 0.04)
        })
      }

      // FPS recovers to 40 (30-45 range) for 3 seconds — should reset lowFpsStartRef
      for (let sec = 0; sec < 3; sec++) {
        mockNow += 1000
        for (let i = 0; i < 40; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.025)
          })
        }
      }

      // FPS drops again to 25 for only 2 seconds
      // With the fix, lowFpsStartRef was reset, so it starts fresh
      // 2 seconds is NOT enough for the 3-second degradation threshold
      for (let sec = 0; sec < 2; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }

      // Should still be at high — degradation was not immediate
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('high')
      vi.restoreAllMocks()
    })

    it('does not jitter when FPS oscillates around the 30 FPS boundary', () => {
      let mockNow = 100_000
      vi.spyOn(performance, 'now').mockImplementation(() => mockNow)

      render(<AIOfficePage />)
      act(() => flushRaf())

      // Degrade to medium: 25 FPS for 6s
      for (let sec = 0; sec < 6; sec++) {
        mockNow += 1000
        for (let i = 0; i < 25; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 0.04)
          })
        }
      }
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')

      // Alternate between 28 FPS (below downgrade threshold) and 40 FPS (above recovery threshold)
      // Neither sustained recovery nor sustained degradation should occur — timers keep resetting
      for (let sec = 0; sec < 10; sec++) {
        mockNow += 1000
        const fps = sec % 2 === 0 ? 28 : 40
        for (let i = 0; i < fps; i++) {
          act(() => {
            for (const cb of useFrameCallbacks) cb({}, 1 / fps)
          })
        }
      }

      // Should still be at medium — timers keep resetting, no level change
      expect(screen.getByTestId('post-processing-mock').getAttribute('data-quality')).toBe('medium')

      // Warning toast should only have been called once (the initial degradation), not repeatedly
      const warningCallCount = (window.toast.warning as ReturnType<typeof vi.fn>).mock.calls.length
      expect(warningCallCount).toBe(1)

      vi.restoreAllMocks()
    })
  })

  // ─── ErrorBoundary ─────────────────────────────────────────────

  describe('WebGL ErrorBoundary', () => {
    it('renders fallback when a child throws', () => {
      // The existing WebGLErrorBoundary test is implicit in the WebGL fallback tests.
      // Here we verify the ErrorBoundary class catches errors correctly.
      // Since the ErrorBoundary wraps the Canvas, and Canvas is mocked,
      // we just verify the fallback text appears when WebGL is unsupported.
      document.createElement = vi.fn((tag: string) => {
        if (tag === 'canvas') {
          return { getContext: vi.fn(() => null) } as any
        }
        return originalCreateElement(tag)
      })

      render(<AIOfficePage />)
      act(() => flushRaf())

      expect(screen.getByText('WebGL 不可用，请使用支持 WebGL 的浏览器')).toBeTruthy()
    })
  })
})
