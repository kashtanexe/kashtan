import { features, isDemoMode } from "@/lib/env";
import type { ExecProfile } from "@/types/domain";

/** On the live site, a paid review is offered only when the payment is real. */
export const fastTrackOffered = (exec: Pick<ExecProfile, "fastTrackEnabled">): boolean => exec.fastTrackEnabled && (features.stripe() || isDemoMode());
