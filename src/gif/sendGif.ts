/*
Copyright 2026 Element Creations Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { MsgType, type MatrixClient } from "matrix-js-sdk/src/matrix";
import { type RoomMessageEventContent } from "matrix-js-sdk/src/types";
import sanitizeFilename from "sanitize-filename";

import { uploadFile } from "../ContentMessages";
import { UserFriendlyError } from "../languageHandler";
import { doMaybeLocalRoomAction } from "../utils/local-room";
import { type GifSelectionPayload } from "./giphy";

export async function buildGifContent(
    cli: MatrixClient,
    roomId: string,
    payload: GifSelectionPayload,
): Promise<RoomMessageEventContent> {
    const response = await fetch(payload.mediaUrl);
    if (!response.ok) {
        throw new UserFriendlyError("slash_command|gif_fetch_failed", {
            statusCode: response.status,
            cause: undefined,
        });
    }

    const blob = await response.blob();
    const title = sanitizeFilename(payload.title || `giphy-${payload.id}`) || `giphy-${payload.id}`;
    const fileName = title.toLowerCase().endsWith(".gif") ? title : `${title}.gif`;

    const file = new File([blob], fileName, {
        type: blob.type || payload.mimeType || "image/gif",
    });

    const uploadResult = await uploadFile(cli, roomId, file);

    const info: Record<string, number | string> = {
        mimetype: file.type,
        size: file.size,
    };

    if (payload.width) {
        info.w = payload.width;
    }
    if (payload.height) {
        info.h = payload.height;
    }

    const content: RoomMessageEventContent = {
        msgtype: MsgType.Image,
        body: fileName,
        info,
    };

    if (uploadResult.file) {
        content.file = uploadResult.file;
    } else if (uploadResult.url) {
        content.url = uploadResult.url;
    }

    return content;
}

export async function sendGifToRoom(
    cli: MatrixClient,
    roomId: string,
    threadId: string | null,
    payload: GifSelectionPayload,
): Promise<void> {
    const content = await buildGifContent(cli, roomId, payload);

    await doMaybeLocalRoomAction(
        roomId,
        (actualRoomId: string) => cli.sendMessage(actualRoomId, threadId, content),
        cli,
    );
}
