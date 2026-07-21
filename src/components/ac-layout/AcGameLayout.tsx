/**
 * 自走棋扑克模式 — PC 三栏布局容器
 */
import type { ReactNode } from 'react';
import './AcGameLayout.scss';

export interface AcGameLayoutProps {
  topBar: ReactNode;
  leftPanel: ReactNode;
  centerPanel: ReactNode;
  rightPanel: ReactNode;
}

export function AcGameLayout({ topBar, leftPanel, centerPanel, rightPanel }: AcGameLayoutProps) {
  return (
    <div className="ac-game">
      <header className="ac-game__header">{topBar}</header>
      <aside className="ac-game__left">{leftPanel}</aside>
      <main className="ac-game__center">{centerPanel}</main>
      <aside className="ac-game__right">{rightPanel}</aside>
    </div>
  );
}
