# 本機語意比對

由同一個網站提供模型及運算程式。瀏覽器按稿件語言載入一份模型，在 Web Worker 中擷取句向量，以餘弦相似度找出候選段落。相似度僅用於排序，不能證實研究目的已獲解答。文稿及向量都不隨模型請求傳送。

- BAAI BGE-small v1.5（MIT，見 LICENSE-BGE.txt）。使用 Xenova 轉出的 ONNX 量化模型及各自的 vocab.txt，採用 CLS pooling。中文 [原模型](https://huggingface.co/BAAI/bge-small-zh-v1.5)／[量化版](https://huggingface.co/Xenova/bge-small-zh-v1.5)，英文 [原模型](https://huggingface.co/BAAI/bge-small-en-v1.5)／[量化版](https://huggingface.co/Xenova/bge-small-en-v1.5)。兩份 model_quantized.onnx 的 SHA-256 依序為 15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc、6c9c6101a956d62dfb5e7190c538226c0c5bb9cb27b651234b6df063ee7dbfe4。
- Microsoft [onnxruntime-web 1.22.0](https://www.npmjs.com/package/onnxruntime-web/v/1.22.0) 取自 npm 套件 dist，見 LICENSE-ORT.txt 及 ThirdPartyNotices.txt。使用單執行緒 WASM，無須跨來源隔離。
