import { CheckCircle2, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { readRepeatInfo } from "@/lib/lastOrderStore";

interface Props {
  orderNumber: string;
  onReorder: () => void;
  compact?: boolean;
}

/** Green confirmation card shown in place of the buy CTA when the customer already has this order.
 *  The server's answer (still on its way / already delivered, status-page link) comes from readRepeatInfo. */
const RepeatOrderBlock = ({ orderNumber, onReorder, compact = false }: Props) => {
  const info = readRepeatInfo(orderNumber);
  const delivered = info?.stage === "delivered";
  const statusLink = info?.trackingToken ? `/t/${info.trackingToken}` : null;
  return (
    <div className={compact ? "w-full space-y-1.5" : "w-full space-y-2"}>
      <div className="rounded-xl border-2 border-success bg-success/10 p-3 text-success-foreground">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
          <div className="space-y-1 text-left">
            <p className="text-sm font-extrabold text-success">
              {delivered ? `✅ ეს ნივთი უკვე მიიღეთ — შეკვეთა #${orderNumber}` : `✅ შენი შეკვეთა #${orderNumber} უკვე მიღებულია`}
            </p>
            <p className="text-xs text-foreground/80 leading-snug">
              {delivered
                ? "გსურთ კიდევ ერთის შეკვეთა? თუ მიღებულ ნივთზე კითხვა ან პრობლემა გაქვთ, მოგვწერეთ."
                : "ოპერატორი დაგიკავშირდებათ დასადასტურებლად. გადაიხდი კურიერთან მიღებისას."}
            </p>
            {!delivered && (
              <p className="text-xs font-semibold text-foreground">
                არ საჭიროებს ხელახლა შეკვეთას.
              </p>
            )}
            {!statusLink && (
              <p className="text-xs text-foreground/70 leading-snug">
                შეკვეთის სტატუსის ბმული SMS-ით გაქვთ მიღებული.
              </p>
            )}
          </div>
        </div>
      </div>
      {statusLink && (
        <Button asChild size={compact ? "sm" : "lg"} className={compact ? "w-full h-10 text-sm font-bold" : "w-full h-12 text-base font-bold"}>
          <Link to={statusLink}>
            <MessageCircle className="w-5 h-5 mr-2" />
            შეკვეთის სტატუსი / მოგვწერეთ
          </Link>
        </Button>
      )}
      <Button
        onClick={onReorder}
        variant="outline"
        size="sm"
        className={delivered
          ? "w-full h-11 text-sm font-bold border-border hover:bg-muted"
          : "w-full h-9 text-xs font-medium text-muted-foreground border-border hover:bg-muted"}
      >
        {delivered ? "დიახ, მინდა კიდევ ერთი" : "მინდა კიდევ ერთი შეკვეთა"}
      </Button>
    </div>
  );
};

export default RepeatOrderBlock;
