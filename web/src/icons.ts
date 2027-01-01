import {
  createIcons,
  BookOpen, Feather, Calculator, FlaskConical, Atom, Dna, Landmark, Globe, Sparkles, Scale, Scroll,
  Building2, Users, Brain, Languages, Cpu, Briefcase, TrendingUp, ChartColumn, Telescope, Palette, Camera,
  Shirt, Wrench, Utensils, Cog, Megaphone, Clapperboard, Music, Drama, PersonStanding, Dumbbell, Laptop,
  Store, HeartPulse, Trophy, Factory, Cloud, CloudOff, RefreshCw, Zap, Flame, Timer, Search, Settings,
  Library, NotebookPen, ListTodo, Bot, Plus, ChevronRight, ChevronLeft, ChevronDown, Check, X, Play, Pause,
  RotateCcw, Trash2, Pencil, Download, Upload, FolderSync, ShieldCheck, Wifi, WifiOff, Link2, ArrowRight,
  ArrowUpRight, Clock, CalendarDays, Target, CircleCheck, Circle, Ellipsis, Send, Menu, House, MoreHorizontal,
  GraduationCap, Lock, FileText, Tag, Folder, Smartphone, Monitor, Layers, Keyboard, Copy, Info, TriangleAlert,
  CircleAlert, Eye, EyeOff, ExternalLink, UserRound, Bell, Command, History, Award, Rocket, Package, Server,
  ListChecks, Filter, SlidersHorizontal, LoaderCircle, FileUp, FileDown, ClipboardCheck, BrainCircuit,
  MessageSquare, Undo2, Maximize2, CircleHelp, BadgeCheck, Calendar, CheckCheck, Inbox, Medal, Lightbulb,
  FolderOpen, ArrowLeft, CirclePlus, CloudUpload, BookMarked, NotebookTabs, SquarePen, ArrowDown, ArrowUp, Volume2,
  VolumeX, PartyPopper, Grid2x2, Map, Workflow, BookOpenCheck, UserPlus, Trash, Minus, Moon, Sun,
  KeyRound, Unplug, Database, Terminal, Puzzle, List, Plug, CornerDownLeft, Brackets, Heart, Square, LogOut,
  PenTool, Box, LogIn, Repeat, CalendarPlus, GripVertical,
  Printer, Quote, Film, Video, LayoutGrid, CirclePlay, CloudDownload, Highlighter,
  Captions, CaptionsOff, HardDriveDownload, MousePointerClick,
  Crown, Star, Gem, BellRing, BellOff, Handshake, Gauge, UserRoundX, Image as ImageIcon,
  Flag, Ban, Compass, CalendarClock, ScanEye, Archive, Mail, AtSign,
  Accessibility, Activity, SkipForward, MessagesSquare, MessageCircleQuestion, Shapes, School, Eraser, Blocks, Sunrise, MousePointer2, DoorOpen, PencilLine,
} from 'lucide';

/** Only icons actually used are included, which keeps the JS bundle small. */
export const ICONS: Record<string, unknown> = {
  BookOpen, Feather, Calculator, FlaskConical, Atom, Dna, Landmark, Globe, Sparkles, Scale, Scroll,
  Building2, Users, Brain, Languages, Cpu, Briefcase, TrendingUp, ChartColumn, Telescope, Palette, Camera,
  Shirt, Wrench, Utensils, Cog, Megaphone, Clapperboard, Music, Drama, PersonStanding, Dumbbell, Laptop,
  Store, HeartPulse, Trophy, Factory, Cloud, CloudOff, RefreshCw, Zap, Flame, Timer, Search, Settings,
  Library, NotebookPen, ListTodo, Bot, Plus, ChevronRight, ChevronLeft, ChevronDown, Check, X, Play, Pause,
  RotateCcw, Trash2, Pencil, Download, Upload, FolderSync, ShieldCheck, Wifi, WifiOff, Link2, ArrowRight,
  ArrowUpRight, Clock, CalendarDays, Target, CircleCheck, Circle, Ellipsis, Send, Menu, House, MoreHorizontal,
  GraduationCap, Lock, FileText, Tag, Folder, Smartphone, Monitor, Layers, Keyboard, Copy, Info, TriangleAlert,
  CircleAlert, Eye, EyeOff, ExternalLink, UserRound, Bell, Command, History, Award, Rocket, Package, Server,
  ListChecks, Filter, SlidersHorizontal, LoaderCircle, FileUp, FileDown, ClipboardCheck, BrainCircuit,
  MessageSquare, Undo2, Maximize2, CircleHelp, BadgeCheck, Calendar, CheckCheck, Inbox, Medal, Lightbulb,
  FolderOpen, ArrowLeft, CirclePlus, CloudUpload, BookMarked, NotebookTabs, SquarePen, ArrowDown, ArrowUp, Volume2,
  VolumeX, PartyPopper, Grid2x2, Map, Workflow, BookOpenCheck, UserPlus, Trash, Minus, Moon, Sun,
  KeyRound, Unplug, Database, Terminal, Puzzle, List, Plug, CornerDownLeft, Brackets, Heart, Square, LogOut,
  PenTool, Box, LogIn, Repeat, CalendarPlus, GripVertical,
  Printer, Quote, Film, Video, LayoutGrid, CirclePlay, CloudDownload, Highlighter,
  Captions, CaptionsOff, HardDriveDownload, MousePointerClick,
  Crown, Star, Gem, BellRing, BellOff, Handshake, Gauge, UserRoundX, Image: ImageIcon,
  Flag, Ban, Compass, CalendarClock, ScanEye, Archive, Mail, AtSign,
  Accessibility, Activity, SkipForward, MessagesSquare, MessageCircleQuestion, Shapes, School, Eraser, Blocks, Sunrise, MousePointer2, DoorOpen, PencilLine,
};

/** Replace <i data-lucide="..."> placeholders with inline SVGs. Safe to call after partial DOM updates. */
export function mountIcons(): void {
  try {
    createIcons({
      icons: ICONS as never,
      attrs: { 'stroke-width': 1.8, 'aria-hidden': 'true' },
    });
  } catch (error) {
    console.warn('Icon mount failed', error);
  }
}
