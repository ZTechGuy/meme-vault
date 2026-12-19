# Meme AI Models & Datasets Reference

## Available Datasets for Future Training

| Dataset | Size | Task | Source |
|---|---|---|---|
| MemeCap | ~5K memes | Caption generation | HuggingFace |
| Hateful Memes (Facebook) | ~10K memes | Harmful content detection | HuggingFace |
| Memotion (SemEval) | ~10K memes | Emotion/sentiment classification | HuggingFace |
| AHA-Memes | ~5K memes | Offensiveness classification | HuggingFace |
| MemeLens | 271,835 memes | 20 meme understanding tasks | HuggingFace |
| Meme-Situations (Vedant3907) | Large | Situation-based classification | HuggingFace |
| BanglaMemeX | ~5K memes | Bangla meme classification | HuggingFace |

## Available Models for Future Integration

| Model | Type | Task | Source |
|---|---|---|---|
| MemeCLIP | CLIP fine-tuned | Meme classification | GitHub |
| MemeLens-VLM | VLM (LoRA) | 20 meme understanding tasks | GitHub |
| Florence-2 | VLM | Image captioning | HuggingFace (microsoft/Florence-2-base) |
| SmolVLM | VLM | Image captioning | HuggingFace (HuggingFaceTB/SmolVLM-256M) |
| Moondream2 | VLM | Image captioning | HuggingFace (vikhyatk/moondream2) |

## Current ML Service Models
- CLIP (ViT-L/14 or ViT-B/32) - semantic search + zero-shot classification
- OCR (Tesseract via rapidocr) - text extraction
- Face recognition (detection + clustering)

## Integration Notes
- VLMs (Florence-2, SmolVLM) require ONNX export for the ML service
- MemeCLIP requires fine-tuning CLIP on meme data
- MemeLens-VLM is a large model (needs GPU for inference)
