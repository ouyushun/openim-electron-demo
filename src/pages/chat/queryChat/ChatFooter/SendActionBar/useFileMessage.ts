import { getSDK, type MessageItem } from "@openim/wasm-client-sdk";
import { v4 as uuidV4 } from "uuid";

import { IMSDK } from "@/layout/MainContentWrap";

export interface FileWithPath extends File {
  path?: string;
}

const assertMessage = (message: MessageItem | ""): MessageItem => {
  if (!message) {
    throw new Error("OpenIM SDK returned an empty image message");
  }
  return message;
};

export function useFileMessage() {
  const getImageMessage = async (file: FileWithPath) => {
    const { width, height } = await getPicInfo(file);
    const baseInfo = {
      uuid: uuidV4(),
      type: file.type,
      size: file.size,
      width,
      height,
      url: URL.createObjectURL(file),
    };

    if (window.electronAPI) {
      if (!file.path) {
        throw new Error("A local file path is required in Electron");
      }

      const imageMessage = assertMessage(
        (await IMSDK.createImageMessageFromFullPath(file.path)).data,
      );
      if (!imageMessage.pictureElem) {
        throw new Error("OpenIM SDK returned an image message without pictureElem");
      }
      imageMessage.pictureElem.sourcePicture.url = baseInfo.url;
      return imageMessage;
    }
    const options = {
      sourcePicture: baseInfo,
      bigPicture: baseInfo,
      snapshotPicture: baseInfo,
      sourcePath: "",
      file,
    };

    // The Electron render proxy hides browser-only file methods even in WASM mode.
    // getSDK returns the same singleton used by the proxy for browser login/send.
    const wasmSDK = getSDK({
      coreWasmPath: "./openIM.wasm",
      sqlWasmPath: "/sql-wasm.wasm",
    });
    return assertMessage((await wasmSDK.createImageMessageByFile(options)).data);
  };

  const getPicInfo = (file: File): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("无法读取图片，请选择有效的 PNG、JPEG 或 WebP 图片"));
      };
      img.src = url;
    });

  return {
    getImageMessage,
  };
}
