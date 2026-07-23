/**
 * 自走棋扑克模式 — PC 三栏布局容器
 */
import type { ReactNode } from 'react';
import './AcGameLayout.scss';

export interface AcGameLayoutProps {
  leftPanel: ReactNode;
  centerPanel: ReactNode;
}

export function AcGameLayout({ leftPanel, centerPanel }: AcGameLayoutProps) {
  return (
    <div className="ac-game">
      <aside className="ac-game__left">{leftPanel}</aside>
      <main className="ac-game__center">{centerPanel}</main>
    </div>
  );
}
