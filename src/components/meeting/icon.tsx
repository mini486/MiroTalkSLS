import {
  Crown, Shield, Lock, Ban, UserX,
  CircleCheck, LoaderCircle, Unplug,
  AppWindow, ArrowLeft, ArrowLeftRight, AudioLines, ChartColumn, Check, ChevronDown, ChevronUp, Circle, Copy, Download,
  EllipsisVertical, Eraser, Expand, FileDown, FileText, Gauge, Globe, Grid3x3, Hand, Image, ImagePlay, Link, LogIn, LogOut,
  Maximize2, MessageSquare, MessagesSquare, Mic, MicOff, Minus, Monitor, MonitorUp, PaintBucket, Paperclip, Pencil,
  PhoneOff, Pin, Plus, RadioTower, RefreshCw, Reply, RotateCcw, Save, Search, Send, Settings, SlidersHorizontal,
  Smartphone, Smile, Square, SquarePen, Trash2, TriangleAlert, Type, Undo2, UserLock, UserPlus, Users, Video, VideoOff,
  Wifi, X, Activity, Languages, ThumbsUp, Heart, Laugh, PartyPopper, Star, createLucideIcon, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const Surprised = createLucideIcon("surprised", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "face" }],
  ["path", { d: "M9 9h.01", key: "left" }],
  ["path", { d: "M15 9h.01", key: "right" }],
  ["circle", { cx: "12", cy: "15.5", r: "2", key: "mouth" }],
]);

/** Every icon in the app is drawn from this one line-icon set (Lucide). */
const ICONS = {
  activity: Activity, "arrow-left": ArrowLeft, mirror: ArrowLeftRight, audio: AudioLines, poll: ChartColumn, check: Check,
  "chevron-down": ChevronDown, "chevron-up": ChevronUp, circle: Circle, copy: Copy, download: Download,
  more: EllipsisVertical, eraser: Eraser, expand: Expand, "file-download": FileDown, notes: FileText, gauge: Gauge,
  globe: Globe, grid: Grid3x3, hand: Hand, image: Image, gif: ImagePlay, link: Link, login: LogIn, logout: LogOut,
  maximize: Maximize2, restore: AppWindow, message: MessageSquare, chat: MessagesSquare, mic: Mic, "mic-off": MicOff,
  line: Minus, monitor: Monitor, screen: MonitorUp, fill: PaintBucket, paperclip: Paperclip, pencil: Pencil,
  "leave-call": PhoneOff, pin: Pin, plus: Plus, signal: RadioTower, refresh: RefreshCw, crown: Crown, shield: Shield, lock: Lock, ban: Ban, "user-x": UserX, unplug: Unplug, "circle-check": CircleCheck, loader: LoaderCircle, reply: Reply, reset: RotateCcw,
  save: Save, search: Search, send: Send, settings: Settings, sliders: SlidersHorizontal, mobile: Smartphone,
  smile: Smile, square: Square, whiteboard: SquarePen, trash: Trash2, warning: TriangleAlert, text: Type, undo: Undo2,
  "user-lock": UserLock, "user-plus": UserPlus, users: Users, video: Video, "video-off": VideoOff, wifi: Wifi, close: X,
  language: Languages, "thumbs-up": ThumbsUp, heart: Heart, laugh: Laugh, surprised: Surprised, party: PartyPopper,
  star: Star,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const Glyph = ICONS[name];
  return <Glyph className={cn("mt-icon", className)} aria-hidden="true" />;
}
