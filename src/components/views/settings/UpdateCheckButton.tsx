/*
Copyright 2024 New Vector Ltd.
Copyright 2020 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import React, { type JSX, type ReactNode, useEffect, useState } from "react";

import { UpdateCheckStatus } from "../../../BasePlatform";
import PlatformPeg from "../../../PlatformPeg";
import { useDispatcher } from "../../../hooks/useDispatcher";
import dis from "../../../dispatcher/dispatcher";
import { Action } from "../../../dispatcher/actions";
import { _t } from "../../../languageHandler";
import InlineSpinner from "../../../components/views/elements/InlineSpinner";
import AccessibleButton from "../../../components/views/elements/AccessibleButton";
import { type CheckUpdatesPayload } from "../../../dispatcher/payloads/CheckUpdatesPayload";
import { getDesktopUpdateBadgeRelease, hasPendingDesktopUpdate } from "../../../utils/desktopUpdates";

function installUpdate(): void {
    PlatformPeg.get()?.installUpdate();
}

function getStatusText(status: UpdateCheckStatus, errorDetail?: string): ReactNode {
    switch (status) {
        case UpdateCheckStatus.Error:
            return _t("update|error_encountered", { errorDetail });
        case UpdateCheckStatus.Checking:
            return _t("update|checking");
        case UpdateCheckStatus.NotAvailable:
            return _t("update|no_update");
        case UpdateCheckStatus.Downloading:
            return _t("update|downloading");
        case UpdateCheckStatus.Ready:
            return _t("update|ready_to_install");
    }
}

const doneStatuses = [UpdateCheckStatus.Ready, UpdateCheckStatus.Error, UpdateCheckStatus.NotAvailable];

const UpdateCheckButton: React.FC = () => {
    const [state, setState] = useState<CheckUpdatesPayload | null>(null);

    useEffect(() => {
        let cancelled = false;
        const platform = PlatformPeg.get();
        if (!platform) {
            return () => {
                cancelled = true;
            };
        }

        void platform
            .canSelfUpdate()
            .then(async (canSelfUpdate) => {
                if (!canSelfUpdate || cancelled) {
                    return;
                }

                const hasPendingUpdate = await hasPendingDesktopUpdate(() => platform.getAppVersion());
                if (hasPendingUpdate && !cancelled) {
                    setState({
                        action: Action.CheckUpdates,
                        status: UpdateCheckStatus.Ready,
                    });
                }
            })
            .catch(() => {
                // no-op
            });

        return () => {
            cancelled = true;
        };
    }, []);

    const onCheckForUpdateClick = (): void => {
        setState(null);
        PlatformPeg.get()?.startUpdateCheck();
    };

    useDispatcher(dis, ({ action, ...params }) => {
        if (action !== Action.CheckUpdates) {
            return;
        }

        const payload = params as CheckUpdatesPayload;
        if (payload.status === UpdateCheckStatus.NotAvailable && getDesktopUpdateBadgeRelease()) {
            setState({
                action: Action.CheckUpdates,
                status: UpdateCheckStatus.Ready,
            });
            return;
        }

        setState(payload);
    });

    const busy = !!state && !doneStatuses.includes(state.status);

    let suffix: JSX.Element | undefined;
    if (state) {
        suffix = (
            <span className="mx_UpdateCheckButton_summary">
                {getStatusText(state.status, state.detail)}
                {busy && <InlineSpinner />}
            </span>
        );
    }

    return (
        <div className="mx_UpdateCheckButton">
            <div className="mx_UpdateCheckButton_actions">
                <AccessibleButton onClick={onCheckForUpdateClick} kind="primary_outline" disabled={busy}>
                    {_t("update|check_action")}
                </AccessibleButton>
                {state?.status === UpdateCheckStatus.Ready && (
                    <AccessibleButton onClick={installUpdate} kind="primary">
                        {_t("action|update")}
                    </AccessibleButton>
                )}
            </div>
            {suffix}
        </div>
    );
};

export default UpdateCheckButton;
