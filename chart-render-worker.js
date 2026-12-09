self.onmessage = async event => {
  const data = event.data || {};
  if (data.type !== "decode" || !(data.blob instanceof Blob)) return;
  try {
    const bitmap = await createImageBitmap(data.blob);
    self.postMessage({ type: "ready", bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ type: "error", message: error?.message || "SVG 解碼失敗" });
  }
};
