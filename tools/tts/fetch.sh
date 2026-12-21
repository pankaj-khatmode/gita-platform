set -e
cd /home/user/tts
mkdir -p model
for f in config.json generation_config.json preprocessor_config.json special_tokens_map.json tokenizer.json tokenizer.model tokenizer_config.json LICENSE NOTICE.md model.safetensors; do
  curl -sfL --retry 5 -C - -o model/$f https://huggingface.co/naklitechie/indic-parler-tts/resolve/main/$f
done
echo "c68daecb60f80c8f1faf0a6d2e6ddd6de8e224fb19750f3e9a33bca43c552c90  model/model.safetensors" | sha256sum -c
echo "bc8fa773221597d09cfadb23a2b1bd717488a0481505469ea56d42cb044de9b5  model/tokenizer.model" | sha256sum -c
echo FETCH_DONE
