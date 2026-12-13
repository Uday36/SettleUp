import { Link } from "react-router-dom";
import { CheckCircle2, Receipt, UserPlus, Users } from "lucide-react";
import UserAvatar from "./UserAvatar";

const formatMoney = (paise = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);

const formatActivityDate = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const SETTLEMENT_BADGE = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  completed: "bg-[#dcfce7] text-[#166534]",
  cancelled: "bg-[#fee2e2] text-[#991b1b]",
};

function ActivityRow({ activity, currentUserId }) {
  const isSameUser = (u) => Boolean(u?._id && String(u._id) === currentUserId);
  const labelUser = (u, fallback = "Member") => {
    const name = u?.name || fallback;
    return isSameUser(u) ? `${name} (You)` : name;
  };

  const actorName = labelUser(activity.actor, "A member");
  const groupName = activity.group?.name || "Group";
  const targetUrl = activity.group?._id ? `/groups/${activity.group._id}` : "/groups";

  let title = "";
  let detail = "";
  let badge = null;
  let badgeIcon = Receipt;
  let badgeTone = "bg-[#f0f1ec] text-[#343a35]";
  let amount = null;
  let amountTone = "text-slate-900";

  if (activity.type === "expense") {
    title = `${actorName} added "${activity.title}"`;
    detail = `${groupName} · Paid by ${labelUser(activity.paidBy, "Unknown")}`;
    badge = (
      <span className="inline-flex items-center rounded-md bg-[#f1f3ee] px-1.5 py-0.5 text-[10px] font-medium capitalize text-[#455046] sm:px-2 sm:text-[11px]">
        {activity.splitType}
      </span>
    );
    badgeIcon = Receipt;
    badgeTone = "bg-[#edf2eb] text-[#455e4c]";
    amount = formatMoney(activity.amountPaise);
  } else if (activity.type === "settlement") {
    const fromName = labelUser(activity.from);
    const toName = labelUser(activity.to);
    title =
      activity.status === "completed"
        ? `${fromName} settled with ${toName}`
        : activity.status === "cancelled"
          ? `${fromName} cancelled payment to ${toName}`
          : `${fromName} recorded payment to ${toName}`;
    detail = groupName;
    badge = (
      <span
        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize sm:px-2.5 sm:text-[11px] ${
          SETTLEMENT_BADGE[activity.status] || "bg-[#f1f3ee] text-[#4b554c]"
        }`}
      >
        {activity.status}
      </span>
    );
    badgeIcon = CheckCircle2;
    badgeTone =
      activity.status === "completed"
        ? "bg-[#dcfce7] text-[#15803d]"
        : activity.status === "cancelled"
          ? "bg-[#fee2e2] text-[#b91c1c]"
          : "bg-[#fef3c7] text-[#92400e]";
    amount = formatMoney(activity.amountPaise);
    amountTone =
      activity.status === "completed"
        ? "text-[#15803d]"
        : activity.status === "cancelled"
          ? "text-[#991b1b] line-through"
          : "text-[#b45309]";
  } else if (activity.type === "group_created") {
    title = `${actorName} created "${groupName}"`;
    detail = "New group started";
    badgeIcon = Users;
    badgeTone = "bg-[#e9efea] text-[#455e4c]";
  } else if (activity.type === "member_joined") {
    title = `${actorName} joined "${groupName}"`;
    detail = "Membership updated";
    badgeIcon = UserPlus;
    badgeTone = "bg-[#e9efea] text-[#455e4c]";
  }

  const ActivityIcon = badgeIcon;

  return (
    <Link
      to={targetUrl}
      className="flex min-w-0 items-center justify-between gap-3 px-4 py-3.5 transition-colors active:bg-[#f3f5f0] hover:bg-[#f9faf7] sm:px-5 sm:py-4"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
        <div className="relative shrink-0">
          <UserAvatar user={activity.actor} size="md" />
          <span
            className={`absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border border-white ${badgeTone}`}
          >
            <ActivityIcon size={11} />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-[13.5px] font-semibold text-slate-900 sm:text-[15px]">
            {title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#555c55] sm:gap-2 sm:text-xs">
            <span className="truncate">{detail}</span>
            {badge}
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right">
        {amount && (
          <p className={`text-[13.5px] font-bold tabular-nums sm:text-[15px] ${amountTone}`}>
            {amount}
          </p>
        )}
        <p className="mt-0.5 text-[11px] text-[#5e655d] sm:text-xs">
          {formatActivityDate(activity.createdAt)}
        </p>
      </div>
    </Link>
  );
}

export default ActivityRow;
