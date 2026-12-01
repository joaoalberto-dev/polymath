"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { nextThemePreference, type ThemePreference } from "@/lib/theme";

const PREFERENCE_DISPLAY = {
  light: { label: "Light theme", Icon: SunIcon },
  dark: { label: "Dark theme", Icon: MoonIcon },
  system: { label: "System theme", Icon: MonitorIcon },
} satisfies Record<ThemePreference, { label: string; Icon: typeof SunIcon }>;

type ThemeToggleProps = {
  preference: ThemePreference;
  onPreferenceChange: (preference: ThemePreference) => void;
};

export function ThemeToggle({ preference, onPreferenceChange }: ThemeToggleProps) {
  const { label, Icon } = PREFERENCE_DISPLAY[preference];
  const next = PREFERENCE_DISPLAY[nextThemePreference(preference)].label;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          className="h-9 px-3"
          title={`Switch to ${next.toLowerCase()}`}
          onClick={() => onPreferenceChange(nextThemePreference(preference))}
        >
          <Icon />
          <span>{label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
