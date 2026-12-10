import { Boxes, FileText, History, LayoutDashboard, Search, Receipt, Users } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab =
  | "dashboard"
  | "expenses"
  | "ledger"
  | "analytics"
  | "gst"
  | "gst_sales"
  | "gst_purchase"
  | "gst_other"
  | "gst_parties"
  | "gst_inventory"
  | "gst_payments"
  | "gst_reports"
  | "gst_tools"
  | "gst_letters"
  | "gst_team"
  | "erp"
  | "settings";

interface Props {
  active: Tab;
  onChange: (t: Tab) => void;
  onSearch: () => void;
}

const ITEMS: { tab: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { tab: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { tab: "gst_sales", label: "Sales", icon: FileText },
  { tab: "gst_parties", label: "Parties", icon: Users },
  { tab: "gst_inventory", label: "Stock", icon: Boxes },
  { tab: "ledger", label: "Ledgers", icon: History },
  { tab: "expenses", label: "Expenses", icon: Receipt },
];

/** Thumb-reachable navigation for phones, where most entries are made. */
export function MobileTabBar({ active, onChange, onSearch }: Props) {
  return (
    <nav
      aria-label="Main"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-card/90 backdrop-blur-xl no-print"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="grid grid-cols-7">
        {ITEMS.map(({ tab, label, icon: Icon }) => {
          const on = active === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onChange(tab)}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors duration-fast",
                on ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid place-items-center h-7 w-10 rounded-full transition-colors duration-fast",
                  on && "bg-brand-100 dark:bg-brand-950",
                )}
              >
                <Icon className="h-[17px] w-[17px]" />
              </span>
              {label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onSearch}
          className="flex flex-col items-center gap-1 py-2 text-[10px] font-medium text-muted-foreground"
        >
          <span className="grid place-items-center h-7 w-10 rounded-full">
            <Search className="h-[17px] w-[17px]" />
          </span>
          More
        </button>
      </div>
    </nav>
  );
}
