# Étape 2 : détection et qualité. OpenCV seul suffit — TensorFlow et
# DeepFace n'arriveront qu'à l'étape 3, pour l'extraction du gabarit.
FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# YuNet : détecteur léger du zoo OpenCV (~230 Ko). Le dépôt stocke ses
# modèles en Git LFS — l'URL « raw » ne renvoie qu'un pointeur de 131
# octets, il faut passer par « media ». Un fichier trop petit est écarté :
# mieux vaut retomber sur Haar que charger un modèle tronqué.
RUN mkdir -p /app/modeles && \
    curl -fsSL -o /app/modeles/face_detection_yunet.onnx \
      https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx \
      || echo "YuNet : téléchargement impossible" ; \
    if [ ! -s /app/modeles/face_detection_yunet.onnx ] || \
       [ "$(stat -c%s /app/modeles/face_detection_yunet.onnx)" -lt 100000 ]; then \
        echo "YuNet écarté (fichier invalide) — repli sur Haar" ; \
        rm -f /app/modeles/face_detection_yunet.onnx ; \
    else \
        echo "YuNet installé : $(stat -c%s /app/modeles/face_detection_yunet.onnx) octets" ; \
    fi

ENV YUNET_MODELE=/app/modeles/face_detection_yunet.onnx

COPY migrations ./migrations
COPY src ./src

ENV PYTHONPATH=/app/src \
    PYTHONUNBUFFERED=1

EXPOSE 3005

HEALTHCHECK --interval=20s --timeout=5s --start-period=20s --retries=5 \
    CMD curl -fs http://localhost:3005/health || exit 1

CMD ["uvicorn", "main:app", "--app-dir", "src", "--host", "0.0.0.0", "--port", "3005"]
