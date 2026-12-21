set -e
cd /home/user/tts
/usr/bin/python3 -m uv venv --allow-existing --python 3.12 .venv
. .venv/bin/activate
/usr/bin/python3 -m uv pip install --python .venv/bin/python --index-url https://download.pytorch.org/whl/cpu "torch==2.5.1" "torchaudio==2.5.1"
/usr/bin/python3 -m uv pip install --python .venv/bin/python "git+https://github.com/huggingface/parler-tts.git" soundfile huggingface_hub
echo SETUP_DONE
