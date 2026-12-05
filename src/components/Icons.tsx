import type { ColorValue } from "react-native";
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";

// All app icons, drawn as SVGs so they look the same on
// iOS, Android, and web. Pass `color` from where the icon is used (the tab bar
// passes orange/gray for active/inactive tabs).
type IconProps = { color: ColorValue; size?: number };

const stroke = {
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function HomeIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 8L11.7317 3.13416C11.9006 3.0497 12.0994 3.0497 12.2683 3.13416L22 8"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M20 11V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V11"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Arrow down into a tray, on Create New Deck's "Import Study Deck" button.
export function DownloadIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 11.5V2.5M5.83333 6.6665L10 11.5L14.1667 6.6665M17.5 12.4998V15.8332C17.5 16.2752 17.3244 16.6991 17.0118 17.0117C16.6993 17.3242 16.2754 17.4998 15.8333 17.4998H4.16667C3.72464 17.4998 3.30072 17.3242 2.98816 17.0117C2.67559 16.6991 2.5 16.2752 2.5 15.8332V12.4998"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Filled page with lines, before the imported file's name on Create New Deck (14 × 18).
export function DocumentIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={14} height={18} viewBox="0 0 14 18" fill="none">
      <Path
        d="M8.16667 4.78125V0H0.875C0.390104 0 0 0.376172 0 0.84375V17.1562C0 17.6238 0.390104 18 0.875 18H13.125C13.6099 18 14 17.6238 14 17.1562V5.625H9.04167C8.56042 5.625 8.16667 5.24531 8.16667 4.78125ZM10.5 13.0781C10.5 13.3102 10.3031 13.5 10.0625 13.5H3.9375C3.69687 13.5 3.5 13.3102 3.5 13.0781V12.7969C3.5 12.5648 3.69687 12.375 3.9375 12.375H10.0625C10.3031 12.375 10.5 12.5648 10.5 12.7969V13.0781ZM10.5 10.8281C10.5 11.0602 10.3031 11.25 10.0625 11.25H3.9375C3.69687 11.25 3.5 11.0602 3.5 10.8281V10.5469C3.5 10.3148 3.69687 10.125 3.9375 10.125H10.0625C10.3031 10.125 10.5 10.3148 10.5 10.5469V10.8281ZM10.5 8.29688V8.57812C10.5 8.81016 10.3031 9 10.0625 9H3.9375C3.69687 9 3.5 8.81016 3.5 8.57812V8.29688C3.5 8.06484 3.69687 7.875 3.9375 7.875H10.0625C10.3031 7.875 10.5 8.06484 10.5 8.29688ZM14 4.28555V4.5H9.33333V0H9.55573C9.78906 0 10.0115 0.0878906 10.1755 0.246094L13.7448 3.69141C13.9089 3.84961 14 4.06406 14 4.28555Z"
        fill={color}
      />
    </Svg>
  );
}

// Arrow up out of a tray, on the Import Study Deck sheet's "Upload File" button.
export function UploadIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.5V12.5M5.83333 6.66667L10 2.5L14.1667 6.66667M17.5 12.5V15.8333C17.5 16.2754 17.3244 16.6993 17.0118 17.0118C16.6993 17.3244 16.2754 17.5 15.8333 17.5H4.16667C3.72464 17.5 3.30072 17.3244 2.98816 17.0118C2.67559 16.6993 2.5 16.2754 2.5 15.8333V12.5"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function PlusIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M8 12H12M12 12H16M12 12V8M12 12V16" stroke={color} {...stroke} />
      <Path
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Book, for the Library tab.
export function LibraryIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 19.5V5C5 3.89543 5.89543 3 7 3H18.4C18.7314 3 19 3.26863 19 3.6V21"
        stroke={color}
        {...stroke}
      />
      <Path d="M9 7L15 7" stroke={color} {...stroke} />
      <Path d="M6.5 15L19 15" stroke={color} {...stroke} />
      <Path d="M6.5 18L19 18" stroke={color} {...stroke} />
      <Path d="M6.5 21L19 21" stroke={color} {...stroke} />
      <Path
        d="M6.5 18C5.5 18 5 17.3284 5 16.5C5 15.6716 5.5 15 6.5 15"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M6.5 21C5.5 21 5 20.3284 5 19.5C5 18.6716 5.5 18 6.5 18"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Three people, for the Community tab.
export function CommunityIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 18V17C7 14.2386 9.23858 12 12 12C14.7614 12 17 14.2386 17 17V18"
        stroke={color}
        {...stroke}
      />
      <Path d="M1 18V17C1 15.3431 2.34315 14 4 14" stroke={color} {...stroke} />
      <Path
        d="M23 18V17C23 15.3431 21.6569 14 20 14"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M15 9C15 10.6569 13.6569 12 12 12C10.3431 12 9 10.6569 9 9C9 7.34315 10.3431 6 12 6C13.6569 6 15 7.34315 15 9Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M6 12C6 13.1046 5.10457 14 4 14C2.89543 14 2 13.1046 2 12C2 10.8954 2.89543 10 4 10C5.10457 10 6 10.8954 6 12Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M22 12C22 13.1046 21.1046 14 20 14C18.8954 14 18 13.1046 18 12C18 10.8954 18.8954 10 20 10C21.1046 10 22 10.8954 22 12Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function ProfileIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M4.27148 18.3457C4.27148 18.3457 6.50051 15.5 12.0005 15.5C17.5005 15.5 19.7295 18.3457 19.7295 18.3457"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M15 9C15 10.6569 13.6569 12 12 12C10.3431 12 9 10.6569 9 9C9 7.34315 10.3431 6 12 6C13.6569 6 15 7.34315 15 9Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function AddIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 12H12M12 12H18M12 12V6M12 12V18" stroke={color} {...stroke} />
    </Svg>
  );
}

// Magnifying glass, for search boxes.
export function SearchIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z"
        stroke={color}
        {...stroke}
      />
      <Path d="M21 21L16.65 16.65" stroke={color} {...stroke} />
    </Svg>
  );
}

export function CheckIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 13L9 17L19 7" stroke={color} {...stroke} />
    </Svg>
  );
}

export function TrashIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M13.3334 6L12.0034 13.5642C11.8913 14.2017 11.3375 14.6667 10.6903 14.6667H5.30991C4.66261 14.6667 4.10881 14.2017 3.99672 13.5642L2.66675 6"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M14 4.00016H10.25M2 4.00016H5.75M5.75 4.00016V2.66683C5.75 1.93045 6.34695 1.3335 7.08333 1.3335H8.91667C9.65307 1.3335 10.25 1.93045 10.25 2.66683V4.00016M5.75 4.00016H10.25"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function LockIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M10.6667 7.99984H11.4C11.7314 7.99984 12 8.26847 12 8.59984V12.7332C12 13.0645 11.7314 13.3332 11.4 13.3332H4.6C4.26863 13.3332 4 13.0645 4 12.7332V8.59984C4 8.26847 4.26863 7.99984 4.6 7.99984H5.33333M10.6667 7.99984V5.33317C10.6667 4.44428 10.1333 2.6665 8 2.6665C5.86667 2.6665 5.33333 4.44428 5.33333 5.33317V7.99984M10.6667 7.99984H5.33333"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Taller lock for the Profile "Signed in on this device" box. It's 14 wide x 18 tall,
// so `size` sets the height and the width scales with it.
export function SignedInLockIcon({ color, size = 18 }: IconProps) {
  return (
    <Svg width={(size * 14) / 18} height={size} viewBox="0 0 14 18" fill="none">
      <Path
        d="M10.75 8.75H12.15C12.4814 8.75 12.75 9.01863 12.75 9.35V16.15C12.75 16.4814 12.4814 16.75 12.15 16.75H1.35C1.01863 16.75 0.75 16.4814 0.75 16.15V9.35C0.75 9.01863 1.01863 8.75 1.35 8.75H2.75M10.75 8.75V4.75C10.75 3.41667 9.95 0.75 6.75 0.75C3.55 0.75 2.75 3.41667 2.75 4.75V8.75M10.75 8.75H2.75"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function EnvelopeIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 9L12 12.5L17 9" stroke={color} {...stroke} />
      <Path
        d="M2 7V17C2 18.1046 2.89543 19 4 19H20C21.1046 19 22 18.1046 22 17V7C22 5.89543 21.1046 5 20 5H4C2.89543 5 2 5.89543 2 7Z"
        stroke={color}
        strokeWidth={1.5}
      />
    </Svg>
  );
}

export function EyeOffIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 3L21 21" stroke={color} {...stroke} />
      <Path
        d="M10.5 10.6771C10.1888 11.0297 10 11.4928 10 12C10 13.1046 10.8954 14 12 14C12.5072 14 12.9703 13.8112 13.3229 13.5"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M7.36185 7.56107C5.68002 8.73965 4.27894 10.4188 3 12C4.88856 14.991 8.2817 18 12 18C13.5499 18 15.0434 17.4772 16.3949 16.6508"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M12 6C16.0084 6 18.7015 9.1582 21 12C20.6815 12.5043 20.3203 13.0092 19.922 13.5"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function EyeIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 12C14 13.1046 13.1046 14 12 14C10.8954 14 10 13.1046 10 12C10 10.8954 10.8954 10 12 10C13.1046 10 14 10.8954 14 12Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M21 12C18.7015 9.1582 16.0084 6 12 6C7.99163 6 5.29855 9.15825 3 12C4.88856 14.991 8.2817 18 12 18C15.7183 18 19.1114 14.991 21 12Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Small check inside a studied day's circle on the streak card.
export function StreakCheckIcon({ color, size = 14 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14" fill="none">
      <Path
        d="M2.9165 7.58331L5.24984 9.91665L11.0832 4.08331"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// The two ribbon tails behind the first-place medal on the Leaderboard.
// 26.917 × 15.583.
export function MedalRibbonIcon() {
  return (
    <Svg width={26.917} height={15.583} viewBox="0 0 27 16" fill="none">
      <Path
        d="M4.25 2.83333L0 14.1667L7.08333 11.3333L11.3333 15.5833L14.1667 2.83333M14.1667 2.83333L17 14.1667L21.25 9.91667L26.9167 11.3333L21.25 0"
        fill="#D57B2B"
      />
    </Svg>
  );
}

// Soft grey dot on the "0 Active Hoppers" pill (dark in the middle, fading at the edge).
export function GreyDotIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Defs>
        <RadialGradient
          id="greyDot"
          cx={9}
          cy={9}
          r={7.5}
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset={0.716346} stopColor="#000000" stopOpacity={0.4} />
          <Stop offset={1} stopColor="#000000" stopOpacity={0.02} />
        </RadialGradient>
      </Defs>
      <Path
        d="M9 16.5C13.1421 16.5 16.5 13.1421 16.5 9C16.5 4.85786 13.1421 1.5 9 1.5C4.85786 1.5 1.5 4.85786 1.5 9C1.5 13.1421 4.85786 16.5 9 16.5Z"
        fill="url(#greyDot)"
      />
    </Svg>
  );
}

// Check in a circle, on the green "Added to Library" toast.
export function CheckCircleIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 12.5L10 15.5L17 8.5" stroke={color} {...stroke} />
      <Path
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Round choice button (Create New Deck's "Visible to"): a ring, with a filled
// 12px dot in the middle when it's the chosen option.
export function RadioIcon({
  color,
  selected,
  size = 24,
}: IconProps & { selected: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 0.75C18.2132 0.75 23.25 5.7868 23.25 12C23.25 18.2132 18.2132 23.25 12 23.25C5.7868 23.25 0.75 18.2132 0.75 12C0.75 5.7868 5.7868 0.75 12 0.75Z"
        stroke={color}
        strokeWidth={1.5}
      />
      {selected && <Circle cx={12} cy={12} r={6} fill={color} />}
    </Svg>
  );
}

// X on a tag chip (Create New Deck), to remove the tag.
export function CloseIcon({ color, size = 16 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M4.50547 11.4951L8.00056 8M8.00056 8L11.4957 4.50491M8.00056 8L4.50547 4.50491M8.00056 8L11.4957 11.4951"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Small flame inside a studied day's circle on the streak card (Weekly activity).
export function StreakFlameIcon({ color, size = 14 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14" fill="none">
      <Path
        d="M7.00033 12.25C5.71166 12.25 4.66699 11.9086 4.66699 10.5C4.66699 8.64366 5.54199 7 6.41699 5.25C6.12533 6.41667 6.41699 10.5 8.45866 7.875C9.91699 10.7917 9.19289 12.25 7.00033 12.25Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M11.6663 7.65625C11.6663 10.5557 9.94519 12.25 6.99967 12.25C4.05416 12.25 2.33301 10.5557 2.33301 7.65625C2.33301 4.75675 6.99967 1.75 6.99967 1.75C6.99967 1.75 11.6663 4.75675 11.6663 7.65625Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Flame for the study streak card.
export function FlameIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21C9.79086 21 8 20.4148 8 18C8 14.8177 9.5 12 11 9C10.5 11 11 18 14.5 13.5C17 18.5 15.7587 21 12 21Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M20 13.125C20 18.0956 17.0495 21 12 21C6.95054 21 4 18.0956 4 13.125C4 8.15444 12 3 12 3C12 3 20 8.15444 20 13.125Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Gear on the study screen's settings button (a filled shape, not an outline).
export function GearIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.078 0C11.372 0 11.635 0.183 11.734 0.457L12.44 2.414C12.6927 2.47667 12.9107 2.54067 13.094 2.606C13.294 2.67733 13.554 2.78733 13.874 2.936L15.518 2.066C15.6521 1.99458 15.8058 1.96874 15.9559 1.99237C16.106 2.016 16.2443 2.08783 16.35 2.197L17.796 3.692C17.988 3.891 18.042 4.182 17.934 4.436L17.163 6.243C17.2903 6.47767 17.393 6.679 17.471 6.847C17.555 7.029 17.659 7.28233 17.783 7.607L19.58 8.377C19.85 8.492 20.017 8.762 19.999 9.051L19.867 11.126C19.858 11.2608 19.8096 11.39 19.7278 11.4975C19.646 11.6051 19.5345 11.6863 19.407 11.731L17.705 12.336C17.6563 12.5707 17.605 12.7727 17.551 12.942C17.4636 13.2044 17.3642 13.4627 17.253 13.716L18.108 15.606C18.1688 15.7387 18.1853 15.8875 18.1551 16.0303C18.1248 16.1731 18.0494 16.3024 17.94 16.399L16.314 17.851C16.2071 17.9466 16.0735 18.0071 15.9311 18.0243C15.7887 18.0414 15.6445 18.0145 15.518 17.947L13.842 17.059C13.5801 17.1984 13.3095 17.321 13.032 17.426L12.3 17.7L11.65 19.5C11.6014 19.6315 11.5144 19.7454 11.4002 19.8269C11.2861 19.9084 11.1502 19.9537 11.01 19.957L9.11 20C8.96605 20.0033 8.82458 19.9622 8.70486 19.8822C8.58514 19.8022 8.493 19.6873 8.441 19.553L7.675 17.526C7.41371 17.4365 7.15495 17.3398 6.899 17.236C6.68972 17.1454 6.4836 17.0477 6.281 16.943L4.381 17.755C4.25586 17.8087 4.11778 17.8247 3.98368 17.801C3.84957 17.7774 3.72527 17.7152 3.626 17.622L2.22 16.303C2.11493 16.2055 2.04337 16.0773 2.01553 15.9366C1.98769 15.796 2.00501 15.6502 2.065 15.52L2.882 13.74C2.77373 13.529 2.673 13.3142 2.58 13.096C2.47167 12.8288 2.37163 12.5584 2.28 12.285L0.490001 11.74C0.344502 11.696 0.217596 11.6052 0.128991 11.4817C0.0403864 11.3582 -0.00495751 11.2089 1.25819e-06 11.057L0.0700013 9.136C0.0752014 9.01072 0.114443 8.88922 0.183509 8.78456C0.252576 8.6799 0.348855 8.59605 0.462001 8.542L2.34 7.64C2.42667 7.32133 2.50333 7.072 2.57 6.892C2.66435 6.65025 2.76912 6.41269 2.884 6.18L2.07 4.46C2.00776 4.32948 1.98874 4.18252 2.01572 4.04045C2.04269 3.89839 2.11425 3.76862 2.22 3.67L3.624 2.344C3.72229 2.25095 3.84545 2.1884 3.97856 2.1639C4.11167 2.13941 4.24903 2.15403 4.374 2.206L6.272 2.99C6.48133 2.85067 6.672 2.736 6.844 2.646C7.04867 2.538 7.32334 2.42267 7.668 2.3L8.328 0.459C8.37729 0.324592 8.4666 0.208527 8.5839 0.126454C8.7012 0.0443815 8.84084 0.000246609 8.984 0L11.078 0ZM10.588 1.377H9.475L8.87 3.071C8.83398 3.16952 8.77627 3.25869 8.70115 3.3319C8.62603 3.40512 8.53541 3.46052 8.436 3.494C8 3.639 7.685 3.764 7.501 3.861C7.305 3.96433 7.05833 4.121 6.761 4.331C6.66424 4.39925 6.55174 4.44184 6.43404 4.45478C6.31634 4.46772 6.19728 4.45059 6.088 4.405L4.258 3.65L3.545 4.324L4.288 5.894C4.33248 5.98741 4.35506 6.08974 4.35402 6.19319C4.35298 6.29665 4.32835 6.3985 4.282 6.491C4.082 6.892 3.947 7.188 3.879 7.37C3.77428 7.67283 3.68418 7.98052 3.609 8.292C3.58388 8.38945 3.53774 8.48023 3.47382 8.55796C3.40991 8.6357 3.32976 8.69851 3.239 8.742L1.449 9.601L1.413 10.581L3.033 11.073C3.248 11.138 3.418 11.303 3.489 11.515C3.64967 11.9963 3.77633 12.3483 3.869 12.571C3.9909 12.8527 4.12571 13.1287 4.273 13.398C4.32283 13.4907 4.35048 13.5936 4.35378 13.6988C4.35708 13.8039 4.33593 13.9084 4.292 14.004L3.541 15.642L4.252 16.31L6.034 15.548C6.12994 15.5068 6.23388 15.4875 6.33822 15.4917C6.44256 15.4958 6.54465 15.5233 6.637 15.572C7.00367 15.764 7.27333 15.8967 7.446 15.97C7.621 16.043 7.956 16.165 8.442 16.331C8.53825 16.3644 8.62606 16.4183 8.69929 16.4892C8.77252 16.56 8.82942 16.6459 8.866 16.741L9.574 18.612L10.5 18.592L11.097 16.938C11.1316 16.8439 11.186 16.7583 11.2566 16.687C11.3272 16.6158 11.4122 16.5605 11.506 16.525L12.543 16.137C12.8057 16.0403 13.1227 15.887 13.494 15.677C13.5966 15.619 13.7122 15.5879 13.83 15.5865C13.9478 15.5851 14.0641 15.6135 14.168 15.669L15.745 16.504L16.632 15.713L15.856 14C15.8161 13.9121 15.7954 13.8167 15.7952 13.7201C15.795 13.6236 15.8154 13.5281 15.855 13.44C16.037 13.033 16.16 12.726 16.222 12.53C16.284 12.3367 16.3457 12.0617 16.407 11.705C16.428 11.5841 16.4808 11.4709 16.5601 11.3772C16.6394 11.2836 16.7422 11.2127 16.858 11.172L18.506 10.587L18.578 9.447L16.958 8.753C16.872 8.71589 16.7943 8.6619 16.7296 8.59422C16.6648 8.52654 16.6143 8.44656 16.581 8.359C16.4657 8.04015 16.3396 7.7253 16.203 7.415C16.0739 7.14473 15.9338 6.87984 15.783 6.621C15.7306 6.5296 15.7002 6.42729 15.6941 6.32212C15.6881 6.21696 15.7065 6.11182 15.748 6.015L16.473 4.315L15.709 3.525L14.221 4.313C14.1239 4.36475 14.016 4.3929 13.9061 4.39516C13.7961 4.39741 13.6871 4.37372 13.588 4.326C13.2724 4.16856 12.9493 4.0264 12.62 3.9C12.3395 3.80529 12.0532 3.72847 11.763 3.67C11.6481 3.64507 11.5413 3.5916 11.4526 3.51452C11.3638 3.43745 11.2958 3.33925 11.255 3.229L10.588 1.377ZM10.024 5.641C12.459 5.641 14.434 7.594 14.434 10.002C14.434 12.41 12.459 14.362 10.024 14.362C7.589 14.362 5.614 12.41 5.614 10.002C5.614 7.594 7.588 5.642 10.024 5.642M10.024 7.02C8.357 7.02 7.006 8.355 7.006 10.003C7.006 11.651 8.357 12.987 10.024 12.987C11.691 12.987 13.041 11.651 13.041 10.003C13.041 8.355 11.691 7.02 10.024 7.02Z"
        fill={color}
      />
    </Svg>
  );
}

// Camera on the profile photo box.
export function CameraIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M1.6665 7.77778V15.5C1.6665 16.6046 2.56193 17.5 3.6665 17.5H16.3332C17.4377 17.5 18.3332 16.6046 18.3332 15.5V7.77778C18.3332 6.70389 17.4626 5.83333 16.3887 5.83333C15.7767 5.83333 15.2004 5.54518 14.8332 5.05556L13.0965 2.74C12.9832 2.58892 12.8054 2.5 12.6165 2.5H7.38317C7.19432 2.5 7.01648 2.58892 6.90317 2.74L5.1665 5.05556C4.79929 5.54518 4.22298 5.83333 3.61095 5.83333C2.53706 5.83333 1.6665 6.70389 1.6665 7.77778Z"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M13.3332 10.8333C13.3332 12.6743 11.8408 14.1667 9.99984 14.1667C8.15889 14.1667 6.6665 12.6743 6.6665 10.8333C6.6665 8.99238 8.15889 7.5 9.99984 7.5C11.8408 7.5 13.3332 8.99238 13.3332 10.8333Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Pencil at the end of an editable field.
export function PencilIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.3632 5.65156L15.8431 4.17157C16.6242 3.39052 17.8905 3.39052 18.6716 4.17157L20.0858 5.58579C20.8668 6.36683 20.8668 7.63316 20.0858 8.41421L18.6058 9.8942M14.3632 5.65156L4.74749 15.2672C4.41542 15.5993 4.21079 16.0376 4.16947 16.5054L3.92738 19.2459C3.87261 19.8659 4.39148 20.3848 5.0115 20.33L7.75191 20.0879C8.21972 20.0466 8.65806 19.8419 8.99013 19.5099L18.6058 9.8942M14.3632 5.65156L18.6058 9.8942"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Back arrow at the top of a page.
export function BackIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path d="M18.75 7.5L11.25 15L18.75 22.5" stroke={color} {...stroke} />
    </Svg>
  );
}

// Three dots ("more options") at the top right of the deck preview.
export function MoreIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M22.5 15.625C22.8452 15.625 23.125 15.3452 23.125 15C23.125 14.6548 22.8452 14.375 22.5 14.375C22.1548 14.375 21.875 14.6548 21.875 15C21.875 15.3452 22.1548 15.625 22.5 15.625Z"
        fill={color}
        stroke={color}
        {...stroke}
      />
      <Path
        d="M15 15.625C15.3452 15.625 15.625 15.3452 15.625 15C15.625 14.6548 15.3452 14.375 15 14.375C14.6548 14.375 14.375 14.6548 14.375 15C14.375 15.3452 14.6548 15.625 15 15.625Z"
        fill={color}
        stroke={color}
        {...stroke}
      />
      <Path
        d="M7.5 15.625C7.84518 15.625 8.125 15.3452 8.125 15C8.125 14.6548 7.84518 14.375 7.5 14.375C7.15482 14.375 6.875 14.6548 6.875 15C6.875 15.3452 7.15482 15.625 7.5 15.625Z"
        fill={color}
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Right arrow at the end of a row that opens another page.
export function ChevronRightIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6L15 12L9 18" stroke={color} {...stroke} />
    </Svg>
  );
}

// Down arrow, on The Feed's button (opens The Feed).
export function ChevronDownIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 9L12 15L18 9" stroke={color} {...stroke} />
    </Svg>
  );
}

// Up arrow, in The Feed's corner (closes The Feed).
export function ChevronUpIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M6 15L12 9L18 15" stroke={color} {...stroke} />
    </Svg>
  );
}

// Raised hand, after "High five sent to …!" in The Feed.
export function HighFiveIcon({ color, size = 24 }: IconProps) {
  const line = { stroke: color, strokeWidth: 1.5, strokeLinecap: "round" } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.1488 9.47163V3.61153C14.1488 2.72151 13.4273 2 12.5373 2C11.6473 2 10.9258 2.72151 10.9258 3.61153V8.44611"
        {...line}
      />
      <Path
        d="M16.346 12.841L18.5217 5.58862C18.7755 4.74265 18.2886 3.85248 17.4394 3.60984C16.5943 3.3684 15.7142 3.8609 15.4779 4.70743L14.1484 9.47149"
        {...line}
      />
      <Path
        d="M5.73663 12.9159L4.68109 10.5745C4.31637 9.76542 4.67439 8.81376 5.48193 8.44574C6.29415 8.07559 7.25251 8.43614 7.61935 9.24985L8.67489 11.5913C9.03961 12.4003 8.68159 13.352 7.87404 13.72C7.06183 14.0901 6.10347 13.7296 5.73663 12.9159Z"
        {...line}
      />
      <Path
        d="M11.7192 12.2615C11.9239 11.694 11.8998 11.0692 11.6518 10.5192L10.5787 8.13874C10.2181 7.33892 9.27613 6.98454 8.4778 7.34836C7.66469 7.71892 7.31885 8.68832 7.71382 9.48986L7.84946 9.76511"
        {...line}
      />
      <Path
        d="M13.8566 17.6767L14.3487 16.6927C14.3976 16.5947 14.3461 16.4763 14.241 16.4454L10.6903 15.4011C9.97853 15.1918 9.51797 14.5038 9.59563 13.766C9.68372 12.9292 10.4284 12.3188 11.2662 12.3968L16.0542 12.8422C16.0542 12.8422 19.8632 13.4282 18.5447 17.2372C17.2262 21.0463 16.7867 22.3648 13.8566 22.3648C11.9521 22.3648 9.16855 22.3648 9.16855 22.3648H8.87555C6.52912 22.3648 4.62697 20.4627 4.62697 18.1163L4.48047 9.91211"
        {...line}
      />
    </Svg>
  );
}

// Profile icon with thicker lines and a filled head, for the Accounts Center button.
export function AccountsCenterIcon({ color, size = 20 }: IconProps) {
  const thickStroke = { ...stroke, strokeWidth: 2 };
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M1.6665 10C1.6665 5.39765 5.39746 1.66669 9.99984 1.66669C14.6022 1.66669 18.3332 5.39765 18.3332 10C18.3332 14.6024 14.6022 18.3334 9.99984 18.3334C5.39746 18.3334 1.6665 14.6024 1.6665 10Z"
        stroke={color}
        {...thickStroke}
      />
      <Path
        d="M3.55957 15.2881C3.55957 15.2881 5.41709 12.9167 10.0004 12.9167C14.5838 12.9167 16.4413 15.2881 16.4413 15.2881"
        stroke={color}
        {...thickStroke}
      />
      <Path
        d="M10 10C11.3807 10 12.5 8.88071 12.5 7.5C12.5 6.11929 11.3807 5 10 5C8.61929 5 7.5 6.11929 7.5 7.5C7.5 8.88071 8.61929 10 10 10Z"
        fill={color}
        stroke={color}
        {...thickStroke}
      />
    </Svg>
  );
}

// A circular arrow, for "Reset progress".
export function ResetIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21.1679 8C19.6247 4.46819 16.1006 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M17 8H21.4C21.7314 8 22 7.73137 22 7.4V3"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// X for closing a full page (Set info), 30 × 30 like the other top-bar icons.
export function CloseLargeIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M8.44783 21.5533L15.0011 15M15.0011 15L21.5544 8.4467M15.0011 15L8.44783 8.4467M15.0011 15L21.5544 21.5533"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

// Check for saving a full page (Edit deck), 30 × 30 to match CloseLargeIcon.
export function CheckLargeIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path d="M6.25 16.25L11.25 21.25L23.75 8.75" stroke={color} {...stroke} />
    </Svg>
  );
}

// ─── Deck Preview's More menu (Edit deck, Set info, Reset progress, Delete Set) ───
// All 30 × 30 so the labels line up.

// The 23 × 23 pencil, centered in a 30 × 30 box like the other menu icons.
export function MenuPencilIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="-3.5 -3.5 30 30" fill="none">
      <Path
        d="M13.825 3.53955L16.0286 1.33601C16.8096 0.554962 18.076 0.554962 18.857 1.33601L21.3319 3.81088C22.1129 4.59193 22.1129 5.85826 21.3319 6.63931L19.1283 8.84285M13.825 3.53955L1.67695 15.6876C1.34487 16.0197 1.14024 16.4581 1.09892 16.9259L0.754057 20.8297C0.699286 21.4497 1.21816 21.9686 1.83817 21.9138L5.74203 21.569C6.20983 21.5276 6.64817 21.323 6.98025 20.9909L19.1283 8.84285M13.825 3.53955L19.1283 8.84285"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function MenuInfoIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path d="M15 14.375V20.625" stroke={color} {...stroke} />
      <Path d="M15 9.3875L15.0125 9.37361" stroke={color} {...stroke} />
      <Path
        d="M27.5 15C27.5 21.9036 21.9036 27.5 15 27.5C8.09644 27.5 2.5 21.9036 2.5 15C2.5 8.09644 8.09644 2.5 15 2.5C21.9036 2.5 27.5 8.09644 27.5 15Z"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function MenuRestartIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M27.3603 16.875C26.4557 22.8891 21.2663 27.5 15 27.5C8.09644 27.5 2.5 21.9036 2.5 15C2.5 8.09644 8.09644 2.5 15 2.5C20.1258 2.5 24.531 5.58524 26.4599 10"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M21.25 10H26.9C27.2314 10 27.5 9.73137 27.5 9.4V3.75"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}

export function MenuTrashIcon({ color, size = 30 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30" fill="none">
      <Path
        d="M25 11.25L22.5062 25.4329C22.2961 26.6283 21.2577 27.5 20.0441 27.5H9.95592C8.74224 27.5 7.70387 26.6283 7.4937 25.4329L5 11.25"
        stroke={color}
        {...stroke}
      />
      <Path
        d="M26.25 7.5H19.2188M3.75 7.5H10.7812M10.7812 7.5V5C10.7812 3.61929 11.9005 2.5 13.2812 2.5H16.7188C18.0995 2.5 19.2188 3.61929 19.2188 5V7.5M10.7812 7.5H19.2188"
        stroke={color}
        {...stroke}
      />
    </Svg>
  );
}
