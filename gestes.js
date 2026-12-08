// TD 4bis : trier des formes avec la main
// À compléter en suivant les étapes de l'énoncé.
//
// Éléments de la page : demarrer, voirCamera, voirPoints, etat, video, calque,
//                       ips, duree, ecart, doigts, geste, score, message

import { SIMULATION, demarrerCameraSimulee, creerDetecteurSimule } from './simulation.js';
import { FilesetResolver, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs';

const video = document.getElementById('video');
const calque = document.getElementById('calque');
const ctx = calque.getContext('2d');
const W = calque.width, H = calque.height;          // 1280 x 720
const etat = document.getElementById('etat');

// Étape 1 : la caméra

let aspect = 16 / 9;

// récupérer flux de caméra
async function demarrerCamera() {

    if (SIMULATION) {
        await demarrerCameraSimulee(video);
    } else {
        video.srcObject = await navigator.mediaDevices.getUserMedia({
            video: {
                width: 1280,
                height: 720
            },
            audio: false
        });

        await video.play();
    }

    // renvoie le rapport largeur/hauteur réel de la caméra après son démarrage
    return video.videoWidth / video.videoHeight;
}


// Étape 2 : le modèle MediaPipe


let detecteur;

async function chargerModele() {

    if (SIMULATION) {
        return creerDetecteurSimule();
    }

    const moteur = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
    );

    return await HandLandmarker.createFromOptions(moteur, {
        baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2
    });
}


// Étape 3 : la boucle et le dessin de la main

function versEcran(point) {
    return {
        x: (1 - point.x) * W,
        y: point.y * H
    };
}

const SEGMENTS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

function boucle(maintenant) {

    // détection des mains
    const res = detecteur.detectForVideo(video, maintenant);

    // suppr tout le canva
    ctx.clearRect(0, 0, W, H);

    // Afficher toutes les mains détectées
    if (document.getElementById('voirPoints').checked) {

        for (const points of res.landmarks) {
            dessinerMain(points, '#00ff88');
        }
    }

    console.log(res.landmarks);

    video.requestVideoFrameCallback(boucle);
}


function dessinerMain(points, couleur) {

    ctx.strokeStyle = couleur;
    ctx.lineWidth = 3;

    // dessiner les segments de la main
    for (const [i, j] of SEGMENTS) {

        // inversion à cause du mode miroir
        const a = versEcran(points[i]);
        const b = versEcran(points[j]);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
    }

    // dessiner les 21 articulations
    ctx.fillStyle = 'white';

    for (const p of points) {

        const position = versEcran(p);

        ctx.beginPath();
        ctx.arc(position.x, position.y, 4, 0, 2 * Math.PI);
        ctx.fill();
    }
}


// Étape 4 : mesurer la main

// Étape 5 : reconnaître le geste

// Étape 6 : le curseur

// Étape 7 : attraper, déplacer, déposer

// Étape 8 : les zones et le score

// Étape 9 : poing maintenu une seconde




// liaison du bouton demarrer avec la fonction de démarrage de la caméra
const boutonDemarrer = document.getElementById('demarrer');

boutonDemarrer.addEventListener('click', async () => {

    boutonDemarrer.disabled = true;

    try {

        
        detecteur = await chargerModele();
        console.log("modele charger");

        aspect = await demarrerCamera();

        etat.textContent = 'Caméra active';

        video.requestVideoFrameCallback(boucle);

        console.log('Aspect :', aspect);
        console.log('Résolution :', video.videoWidth, video.videoHeight);
        console.log('Détecteur :', detecteur);


    } catch (err) {
        etat.textContent = 'Erreur : ' + err.message;

        boutonDemarrer.disabled = false;
    }
});

