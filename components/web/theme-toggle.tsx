"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ThemeToggle() {
  const { setTheme } = useTheme();

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selectedTheme = React.useRef(false);

  function selectTheme(theme: string) {
    selectedTheme.current = true;
    setTheme(theme);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          variant="outline"
          size="icon"
          className="density-navbar-bell bg-transparent dark:bg-transparent"
        >
          <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="density-menu"
        onCloseAutoFocus={(event) => {
          if (!selectedTheme.current) return;
          selectedTheme.current = false;
          event.preventDefault();
          triggerRef.current?.focus({ preventScroll: true });
        }}
      >
        <DropdownMenuItem onSelect={() => selectTheme("light")}>
          Light
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => selectTheme("dark")}>
          Dark
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => selectTheme("system")}>
          System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
