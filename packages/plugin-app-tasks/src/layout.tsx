"use client";

import { Suspense, type ReactNode } from "react";
import { AssistantOpenContext } from "@/components/agent/assistant-open-state";
import { useAssistantPanel } from "@/components/agent/use-assistant-panel";
import { AuthGuard } from "@/components/auth/auth-guard";
import { ComposeProvider } from "@/components/compose/compose-context";
import { FloatingComposer } from "@/components/compose/floating-composer";
import { HeaderSearch } from "@/components/header-search";
import { MailSearchProvider } from "@/components/mail-search/mail-search-context";
import { MailboxProvider } from "@/components/mailbox-provider";
import { MailboxSelector } from "@/components/mailbox-selector";
import { SettingsModal } from "@/components/settings/settings-modal";
import { ShortcutsProvider } from "@/components/shortcuts";
import { MobileMenuButton, SidebarAside } from "@/components/sidebar-aside";
import { SidebarHeader } from "@/components/sidebar-header";
import { SidebarResizeBoundary } from "@/components/sidebar-resize-boundary";
import { SidebarProvider } from "@/components/sidebar-state";
import { SkipToContent } from "@/components/skip-to-content";

export function TasksLayout({ children }: { children: ReactNode }) {
	return (
		<AuthGuard>
			<SidebarProvider mobileOverlay>
				<MailboxProvider>
					<ComposeProvider>
						<MailSearchProvider>
							<ShortcutsProvider>{children}</ShortcutsProvider>
						</MailSearchProvider>
					</ComposeProvider>
				</MailboxProvider>
			</SidebarProvider>
		</AuthGuard>
	);
}

type FrameProps = {
	search: string;
	onSearch: (value: string) => void;
	navigation: ReactNode;
	children: ReactNode;
};

export function TasksFrame({ search, onSearch, navigation, children }: FrameProps) {
	const assistant = useAssistantPanel();
	return (
		<div className="safe-area grid h-dvh grid-cols-1 overflow-hidden bg-canvas text-fg transition-[grid-template-columns] duration-(--sidebar-transition-duration) md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
			<SkipToContent />
			<SidebarAside>
				<div className="flex h-full min-h-0 flex-col">
					<div className="shrink-0 px-3 pt-4"><SidebarHeader href="/inbox" /></div>
					<div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">{navigation}</div>
				</div>
				<SidebarResizeBoundary />
			</SidebarAside>
			<div className="flex min-h-0 min-w-0 flex-col">
				<header className="flex h-16 w-full shrink-0 items-center gap-3 pr-4 text-sm">
					<MobileMenuButton className="ml-2" />
					<HeaderSearch value={search} onChange={onSearch} label="Search tasks" placeholder="Search tasks, lists and notes" />
					<div className="flex shrink-0 items-center gap-1">
						<Suspense fallback={null}><SettingsModal /></Suspense>
						{assistant.button}
						<MailboxSelector />
					</div>
				</header>
				<div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
					<AssistantOpenContext.Provider value={assistant.visible}>
						<main id="main-content" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden focus:outline-none md:pr-4" aria-hidden={assistant.covering} inert={assistant.covering}>
							{children}
						</main>
					</AssistantOpenContext.Provider>
					{assistant.panel}
				</div>
			</div>
			<FloatingComposer />
		</div>
	);
}
