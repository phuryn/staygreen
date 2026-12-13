import { list } from "@/components/landing/plan-copy";
import { plural } from "./format";
import { stripeDeliveryDefaults } from "./monitor-input";
import { STRIPE_CRITICAL, stripeCriticalEventLabels } from "./service-monitor";

const events = list(STRIPE_CRITICAL.map(event => stripeCriticalEventLabels[event] ?? `a ${event} event`), "or");
const { failureThreshold, windowMin } = stripeDeliveryDefaults;

export const stripeAlertCopy = `By default, one failed delivery for ${events} triggers an alert. For other events, alerts start at ${plural(failureThreshold, "failure")} in ${plural(windowMin, "minute")}. You can change which events alert after one failure and how many failures trigger an alert.`;
