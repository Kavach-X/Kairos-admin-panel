import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Activity01Icon,
  Add01Icon,
  Alert02Icon,
  AlertCircleIcon,
  ArrowDataTransferHorizontalIcon,
  ArrowDown01Icon,
  ArrowDownRight01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowTurnBackwardIcon,
  ArrowUp01Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  BankIcon,
  Building03Icon,
  Calendar01Icon,
  Calendar03Icon,
  CalendarCheckIn01Icon,
  CalendarLock01Icon,
  Call02Icon,
  Camera01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  ChartColumnIcon,
  CheckmarkCircle02Icon,
  CircleIcon,
  Clock01Icon,
  Coins01Icon,
  CommandIcon,
  ComputerTerminal01Icon,
  Copy01Icon,
  CpuIcon,
  CreditCardIcon,
  DashboardSquare02Icon,
  Delete02Icon,
  Download01Icon,
  DragDropVerticalIcon,
  File02Icon,
  FileAddIcon,
  FilterHorizontalIcon,
  FloppyDiskIcon,
  HardDriveIcon,
  Home01Icon,
  HourglassIcon,
  ImageNotFound01Icon,
  InformationCircleIcon,
  Invoice01Icon,
  Key01Icon,
  KeyboardIcon,
  Layers01Icon,
  LinkSquare02Icon,
  Loading03Icon,
  Logout01Icon,
  Mail01Icon,
  Maximize01Icon,
  Money01Icon,
  MoreHorizontalIcon,
  MoreVerticalIcon,
  NetworkIcon,
  Notification03Icon,
  Package01Icon,
  PencilEdit01Icon,
  PlayIcon,
  PowerSocket01Icon,
  PrinterIcon,
  QrCodeIcon,
  Refresh01Icon,
  RotateClockwiseIcon,
  RotateLeft01Icon,
  Search01Icon,
  SecurityCheckIcon,
  SecurityWarningIcon,
  SentIcon,
  Settings02Icon,
  SidebarLeft01Icon,
  SlidersHorizontalIcon,
  SparklesIcon,
  Store01Icon,
  Tag01Icon,
  Task01Icon,
  Tick02Icon,
  Ticket01Icon,
  Timer01Icon,
  TruckDeliveryIcon,
  UnavailableIcon,
  Unlink01Icon,
  UserGroupIcon,
  UserIcon,
  Video01Icon,
  ViewIcon,
  ViewOffIcon,
  Wallet01Icon,
  Wifi01Icon,
  WifiOff01Icon,
  Wrench01Icon,
  ComputerIcon,
  Moon02Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";

/**
 * The panel's icons: Hugeicons (stroke style), behind the names the code already uses, so a page imports
 * `{ Search, Plus }` from here and never from an icon library directly. Size comes from the className (size-4 etc.);
 * the default stroke is a little lighter than Lucide's for a calmer, more premium look.
 */

export type IconProps = Omit<React.SVGProps<SVGSVGElement>, "ref"> & { size?: number | string; strokeWidth?: number | string };
/** Kept under the old name so existing `icon: LucideIcon` props keep working. */
export type LucideIcon = React.ForwardRefExoticComponent<IconProps & React.RefAttributes<SVGSVGElement>>;
export type AppIcon = LucideIcon;

type IconData = React.ComponentProps<typeof HugeiconsIcon>["icon"];
function make(icon: IconData, name: string): LucideIcon {
  const C = React.forwardRef<SVGSVGElement, IconProps>(function Icon({ size = 16, strokeWidth = 1.6, ...props }, ref) {
    return <HugeiconsIcon ref={ref} icon={icon} size={size} strokeWidth={Number(strokeWidth)} {...props} />;
  });
  C.displayName = name;
  return C;
}

export const Sun = make(Sun03Icon, "Sun");
export const Moon = make(Moon02Icon, "Moon");
export const Monitor = make(ComputerIcon, "Monitor");
export const Activity = make(Activity01Icon, "Activity");
export const AlertCircle = make(AlertCircleIcon, "AlertCircle");
export const AlertTriangle = make(Alert02Icon, "AlertTriangle");
export const ArrowDownRight = make(ArrowDownRight01Icon, "ArrowDownRight");
export const ArrowLeft = make(ArrowLeft02Icon, "ArrowLeft");
export const ArrowLeftRight = make(ArrowDataTransferHorizontalIcon, "ArrowLeftRight");
export const ArrowRight = make(ArrowRight02Icon, "ArrowRight");
export const ArrowUp = make(ArrowUp02Icon, "ArrowUp");
export const ArrowUpRight = make(ArrowUpRight01Icon, "ArrowUpRight");
export const Ban = make(UnavailableIcon, "Ban");
export const Banknote = make(Money01Icon, "Banknote");
export const Bell = make(Notification03Icon, "Bell");
export const Building2 = make(Building03Icon, "Building2");
export const Calendar = make(Calendar03Icon, "Calendar");
export const CalendarCheck = make(CalendarCheckIn01Icon, "CalendarCheck");
export const CalendarClock = make(CalendarLock01Icon, "CalendarClock");
export const CalendarRange = make(Calendar01Icon, "CalendarRange");
export const Camera = make(Camera01Icon, "Camera");
export const ChartColumn = make(ChartColumnIcon, "ChartColumn");
export const Check = make(Tick02Icon, "Check");
export const CheckCircle2 = make(CheckmarkCircle02Icon, "CheckCircle2");
export const CheckIcon = make(Tick02Icon, "CheckIcon");
export const ChevronDown = make(ArrowDown01Icon, "ChevronDown");
export const ChevronRight = make(ArrowRight01Icon, "ChevronRight");
export const ChevronRightIcon = make(ArrowRight01Icon, "ChevronRightIcon");
export const ChevronUp = make(ArrowUp01Icon, "ChevronUp");
export const Circle = make(CircleIcon, "Circle");
export const CircleAlert = make(AlertCircleIcon, "CircleAlert");
export const CircleAlertIcon = make(AlertCircleIcon, "CircleAlertIcon");
export const CircleCheckIcon = make(CheckmarkCircle02Icon, "CircleCheckIcon");
export const ClipboardList = make(Task01Icon, "ClipboardList");
export const Clock = make(Clock01Icon, "Clock");
export const Command = make(CommandIcon, "Command");
export const Copy = make(Copy01Icon, "Copy");
export const CornerDownLeft = make(ArrowTurnBackwardIcon, "CornerDownLeft");
export const Cpu = make(CpuIcon, "Cpu");
export const CreditCard = make(CreditCardIcon, "CreditCard");
export const Download = make(Download01Icon, "Download");
export const ExternalLink = make(LinkSquare02Icon, "ExternalLink");
export const Eye = make(ViewIcon, "Eye");
export const EyeOff = make(ViewOffIcon, "EyeOff");
export const FilePlus2 = make(FileAddIcon, "FilePlus2");
export const FileText = make(File02Icon, "FileText");
export const Filter = make(FilterHorizontalIcon, "Filter");
export const GripVertical = make(DragDropVerticalIcon, "GripVertical");
export const HandCoins = make(Coins01Icon, "HandCoins");
export const HardDrive = make(HardDriveIcon, "HardDrive");
export const Home = make(Home01Icon, "Home");
export const Hourglass = make(HourglassIcon, "Hourglass");
export const ImageOff = make(ImageNotFound01Icon, "ImageOff");
export const Info = make(InformationCircleIcon, "Info");
export const InfoIcon = make(InformationCircleIcon, "InfoIcon");
export const KeyRound = make(Key01Icon, "KeyRound");
export const Keyboard = make(KeyboardIcon, "Keyboard");
export const Landmark = make(BankIcon, "Landmark");
export const Layers = make(Layers01Icon, "Layers");
export const LayoutGrid = make(DashboardSquare02Icon, "LayoutGrid");
export const Loader2 = make(Loading03Icon, "Loader2");
export const Loader2Icon = make(Loading03Icon, "Loader2Icon");
export const LogOut = make(Logout01Icon, "LogOut");
export const Mail = make(Mail01Icon, "Mail");
export const Maximize2 = make(Maximize01Icon, "Maximize2");
export const MoreHorizontal = make(MoreHorizontalIcon, "MoreHorizontal");
export const MoreVertical = make(MoreVerticalIcon, "MoreVertical");
export const Network = make(NetworkIcon, "Network");
export const Package = make(Package01Icon, "Package");
export const PanelLeftIcon = make(SidebarLeft01Icon, "PanelLeftIcon");
export const Pencil = make(PencilEdit01Icon, "Pencil");
export const Phone = make(Call02Icon, "Phone");
export const Play = make(PlayIcon, "Play");
export const Plus = make(Add01Icon, "Plus");
export const PowerOff = make(PowerSocket01Icon, "PowerOff");
export const Printer = make(PrinterIcon, "Printer");
export const QrCode = make(QrCodeIcon, "QrCode");
export const Radio = make(Wifi01Icon, "Radio");
export const Receipt = make(Invoice01Icon, "Receipt");
export const RefreshCw = make(Refresh01Icon, "RefreshCw");
export const RotateCcw = make(RotateLeft01Icon, "RotateCcw");
export const RotateCw = make(RotateClockwiseIcon, "RotateCw");
export const Save = make(FloppyDiskIcon, "Save");
export const Search = make(Search01Icon, "Search");
export const Send = make(SentIcon, "Send");
export const Settings = make(Settings02Icon, "Settings");
export const ShieldAlert = make(SecurityWarningIcon, "ShieldAlert");
export const ShieldCheck = make(SecurityCheckIcon, "ShieldCheck");
export const SlidersHorizontal = make(SlidersHorizontalIcon, "SlidersHorizontal");
export const Sparkles = make(SparklesIcon, "Sparkles");
export const Store = make(Store01Icon, "Store");
export const Tag = make(Tag01Icon, "Tag");
export const Terminal = make(ComputerTerminal01Icon, "Terminal");
export const Ticket = make(Ticket01Icon, "Ticket");
export const Timer = make(Timer01Icon, "Timer");
export const Trash2 = make(Delete02Icon, "Trash2");
export const TriangleAlert = make(Alert02Icon, "TriangleAlert");
export const TriangleAlertIcon = make(Alert02Icon, "TriangleAlertIcon");
export const Truck = make(TruckDeliveryIcon, "Truck");
export const Unlink = make(Unlink01Icon, "Unlink");
export const User = make(UserIcon, "User");
export const Users = make(UserGroupIcon, "Users");
export const Video = make(Video01Icon, "Video");
export const Wallet = make(Wallet01Icon, "Wallet");
export const WifiOff = make(WifiOff01Icon, "WifiOff");
export const Wrench = make(Wrench01Icon, "Wrench");
export const X = make(Cancel01Icon, "X");
export const XCircle = make(CancelCircleIcon, "XCircle");
export const XIcon = make(Cancel01Icon, "XIcon");
