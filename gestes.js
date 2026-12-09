// Orchestre gestuel : perception, suivi des mains, notes et affichage.
import { SIMULATION, demarrerCameraSimulee, creerDetecteurSimule } from './simulation.js';

import { initialiserAudio, majInstrument, couperInstruments } from './audio.js';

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

    // Importer MediaPipe seulement en mode webcam : la simulation reste utilisable hors ligne.
    const { FilesetResolver, HandLandmarker } = await import(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs'
    );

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


const mains = [
    {
        nom: 'Gauche',
        couleur: '#a855f7',
        pince: false,
        compteurFrame: 0,
        positionDerniereImage: null,
        positionAvantDerniereImage: null,
        positionVerticaleLissee: null,
        indiceNote: null,
        octave: 3
    },
    {
        nom: 'Droite',
        couleur: '#00ff88',
        pince: false,
        compteurFrame: 0,
        positionDerniereImage: null,
        positionAvantDerniereImage: null,
        positionVerticaleLissee: null,
        indiceNote: null,
        octave: 4
    }
];

let nbImages = 0;
let dernierTemps = null;
let derniereImageTraitee = null;

function majFPS(temps) {

    if (dernierTemps === null) {
        dernierTemps = temps;
    }

    nbImages++;

    const duree = temps - dernierTemps;

    if (duree >= 1000) {

        const fps = nbImages * 1000 / duree;

        document.getElementById('ips').textContent = fps.toFixed(1);

        nbImages = 0;
        dernierTemps = temps;
    }
}




function traiterImage(maintenant) {

    // Détection des mains et mesure du temps de détection
    const debut = performance.now();

    const res = detecteur.detectForVideo(video, maintenant);

    const dureeDetection = performance.now() - debut;

    document.getElementById('duree').textContent =
        dureeDetection.toFixed(1) + ' ms';

    ctx.clearRect(0, 0, W, H);

    // Identifier les deux mains
    const mainsAssociees = associerMains(res.landmarks);

    const ecartsPouceIndex = [];
    const gestesDetectes = [];
    const notesDetectees = [];

    // Traiter les deux mains de notre application
    for (let i = 0; i < mains.length; i++) {

        const main = mains[i];
        const points = mainsAssociees[i];

        // Si cette main est absente
        if (points === null) {

            // Une main absente doit immédiatement devenir silencieuse.
            majInstrument(i, false);
            main.pince = false;
            main.compteurFrame = 0;

            main.positionDerniereImage = null;
            main.positionAvantDerniereImage = null;
            main.positionVerticaleLissee = null;
            main.indiceNote = null;

            ecartsPouceIndex.push(main.nom + ' : –');
            gestesDetectes.push(main.nom + ' : Absente');
            notesDetectees.push(main.nom + ' : –');

            continue;
        }

        // Mémoriser la position de la main
        const centre = centreMain(points);

        main.positionAvantDerniereImage =
            main.positionDerniereImage;

        main.positionDerniereImage = centre;

        // Mesurer et reconnaître le pincement
        const mesures = mesurer(points);

        majPincement(main, mesures);

        // Déterminer la note
        majNote(main, centre);

        // Un instrument par main : jouer, changer de note ou se taire.
        majInstrument(i, main.pince && !document.hidden, frequenceNote(main));

        // Dessiner la main
        const couleur = main.couleur;

        if (document.getElementById('voirPoints').checked) {

            dessinerMain(points, couleur);

            // Afficher l'identité de la main
            const positionEcran = versEcran(centre);

            ctx.fillStyle = main.couleur;
            ctx.font = 'bold 22px Arial';

            ctx.fillText(
                main.nom,
                positionEcran.x + 15,
                positionEcran.y + 30
            );
        }

        // Le curseur indique le point de mesure de la hauteur.
        dessinerCurseur(main, centre);

        // Préparer les informations à afficher
        ecartsPouceIndex.push(
            main.nom + ' : ' +
            mesures.ecartPouceIndex.toFixed(2)
        );

        gestesDetectes.push(
            main.nom + ' : ' +
            (main.pince ? 'Pincement' : 'Repos')
        );

        notesDetectees.push(
            main.nom + ' : ' + nomNote(main)
        );
    }

    // Afficher les informations
    document.getElementById('ecart').textContent =
        ecartsPouceIndex.join(' / ');

    document.getElementById('geste').textContent =
        gestesDetectes.join(' / ');

    document.getElementById('notes').textContent =
        notesDetectees.join(' / ');

    dessinerEchelles();
    majFPS(maintenant);
    derniereImageTraitee = performance.now();
}




// En cas d'erreur, couper le son et arrêter la boucle.
function boucle(maintenant) {
    try {
        traiterImage(maintenant);
        video.requestVideoFrameCallback(boucle);
    } catch (err) {
        couperInstruments();
        etat.textContent = 'Erreur de détection : ' + err.message + ' (rechargez la page)';
        console.error(err);
    }
}

function dessinerMain(points, couleur) {

    ctx.strokeStyle = couleur;
    ctx.lineWidth = 3;

    // dessiner les 21 articulations
    ctx.fillStyle = 'white';

    for (const p of points) {

        const position = versEcran(p);

        ctx.beginPath();
        ctx.arc(position.x, position.y, 4, 0, 2 * Math.PI);
        ctx.fill();
    }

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


}


// Étape 4 : mesurer la main

function dist(pointA, pointB) {
    return Math.hypot((pointA.x - pointB.x) * aspect, pointA.y - pointB.y);
}

function tailleMain(points) {
    return dist(points[0], points[9]); // point 0 ça correspond à base de la main et le 9 c'est le point juste en dessous du début du majeur
}

function mesurer(points) {

    const tailleReference = tailleMain(points);
    const ecartPouceIndex = tailleReference > 0.000001
        ? dist(points[4], points[8]) / tailleReference
        : Infinity;

    const indexLoin = dist(points[8], points[0]) > dist(points[5], points[0]) * 1.15;

    return { ecartPouceIndex, indexLoin };
}

// Étape 5 : reconnaître le geste

const ENTREE_PINCE = 0.35;
const SORTIE_PINCE = 0.50;
const STABILITE = 3;

function estPince(mesures, pinceAvant) {

    const seuil = pinceAvant ? SORTIE_PINCE : ENTREE_PINCE;
    return mesures.indexLoin && mesures.ecartPouceIndex < seuil;
}

function majPincement(main, mesures) {

    const pincementDetecte = estPince(mesures, main.pince);

    if (pincementDetecte === main.pince) {
        main.compteurFrame = 0;
    } else {
        main.compteurFrame++;

        if (main.compteurFrame >= STABILITE) {
            main.pince = pincementDetecte;
            main.compteurFrame = 0;
        }
    }

    return main.pince;
}

// Étape 6 : identification des mains

function centreMain(points) {

    return {
        x: (points[0].x + points[9].x) / 2,
        y: (points[0].y + points[9].y) / 2
    };
}

function distanceSuivi(main, centreDetecte) {

    const dernierePosition = main.positionDerniereImage;
    const anciennePosition = main.positionAvantDerniereImage;

    if (dernierePosition === null) {
        return Infinity;
    }

    if (anciennePosition === null) {
        return dist(dernierePosition, centreDetecte);
    }

    const positionEstimee = {
        x: dernierePosition.x + (dernierePosition.x - anciennePosition.x),
        y: dernierePosition.y + (dernierePosition.y - anciennePosition.y)
    };

    return dist(positionEstimee, centreDetecte);
}



function associerMains(landmarks) {

    // resultat : [points main gauche, points main droite]
    const mainsAssociees = [null, null];

    const centres = landmarks.map(points => centreMain(points));

    const gaucheConnue = mains[0].positionDerniereImage !== null;
    const droiteConnue = mains[1].positionDerniereImage !== null;

    // aucune main détectée
    if (landmarks.length === 0) {
        return mainsAssociees;
    }

    // une seule main détectée
    if (landmarks.length === 1) {

        let indiceMain;

        if (!gaucheConnue && !droiteConnue) {

            // Coordonnées caméra : inversion à cause du miroir
            indiceMain = centres[0].x > 0.5 ? 0 : 1;

        } else {

            const distanceGauche = distanceSuivi(mains[0], centres[0]);
            const distanceDroite = distanceSuivi(mains[1], centres[0]);

            indiceMain = distanceGauche <= distanceDroite ? 0 : 1;
        }

        mainsAssociees[indiceMain] = landmarks[0];

        return mainsAssociees;
    }

    // deux mains détectées
    let indiceGauche;

    if (gaucheConnue && droiteConnue) {

        // Association : première à gauche, deuxième à droite
        const distanceA =
            distanceSuivi(mains[0], centres[0]) +
            distanceSuivi(mains[1], centres[1]);

        // Association inverse
        const distanceB =
            distanceSuivi(mains[0], centres[1]) +
            distanceSuivi(mains[1], centres[0]);

        indiceGauche = distanceA <= distanceB ? 0 : 1;

    } else if (gaucheConnue) {

        indiceGauche =
            distanceSuivi(mains[0], centres[0]) <=
            distanceSuivi(mains[0], centres[1]) ? 0 : 1;

    } else if (droiteConnue) {

        indiceGauche =
            distanceSuivi(mains[1], centres[0]) <=
            distanceSuivi(mains[1], centres[1]) ? 1 : 0;

    } else {

        // première apparition des deux mains
        indiceGauche = centres[0].x > centres[1].x ? 0 : 1;
    }

    mainsAssociees[0] = landmarks[indiceGauche];
    mainsAssociees[1] = landmarks[1 - indiceGauche];

    return mainsAssociees;
}


// Étape 7 : choix de la note musicale

const GAMME = [
    { nom: 'Do', freq: 261.63 },
    { nom: 'Ré', freq: 293.66 },
    { nom: 'Mi', freq: 329.63 },
    { nom: 'Fa', freq: 349.23 },
    { nom: 'Sol', freq: 392.00 },
    { nom: 'La', freq: 440.00 },
    { nom: 'Si', freq: 493.88 },
    { nom: 'Do', freq: 523.25 }
];

const ALPHA_HAUTEUR = 0.5;
const MARGE_NOTE = 0.15;

const LIMITE_HAUTE = 0.15;
const LIMITE_BASSE = 0.85;


function majNote(main, centre) {

    if (main.positionVerticaleLissee === null) {
        main.positionVerticaleLissee = centre.y;
    } else {
        main.positionVerticaleLissee += ALPHA_HAUTEUR * (centre.y - main.positionVerticaleLissee);
    }

    // convertir la hauteur en position dans la gamme
    const hauteur = (LIMITE_BASSE - main.positionVerticaleLissee) / (LIMITE_BASSE - LIMITE_HAUTE);

    const positionDansGamme = Math.max(0, Math.min(GAMME.length, hauteur * GAMME.length));

    const indiceNoteDetectee = Math.min(GAMME.length - 1, Math.floor(positionDansGamme));

    // première note de la main
    if (main.indiceNote === null) {

        main.indiceNote = indiceNoteDetectee;

    } else if (
        positionDansGamme >= main.indiceNote + 1 + MARGE_NOTE ||
        positionDansGamme < main.indiceNote - MARGE_NOTE
    ) {

        // changer uniquement si on dépasse la marge
        main.indiceNote = indiceNoteDetectee;
    }
}

function nomNote(main) {

    const note = GAMME[main.indiceNote];

    const octave = main.indiceNote === GAMME.length - 1 ? main.octave + 1 : main.octave;

    return note.nom + octave;
}

function frequenceNote(main) {

    const note = GAMME[main.indiceNote];

    return note.freq * Math.pow(2, main.octave - 4);
}




// Étape 8 : retour visuel, une échelle verticale par instrument.
function dessinerCurseur(main, centre) {
    const positionEcran = versEcran(centre);
    ctx.save();
    ctx.strokeStyle = main.couleur;
    ctx.fillStyle = main.couleur;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(positionEcran.x, positionEcran.y, 13, 0, 2 * Math.PI);
    if (main.pince) {
        ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
}

function dessinerEchelle(main, x) {
    const largeur = 124;
    const hauteurBande = (LIMITE_BASSE - LIMITE_HAUTE) * H / GAMME.length;
    const debutY = LIMITE_HAUTE * H;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px Arial';
    ctx.fillStyle = main.couleur;
    ctx.fillText(main.nom, x + largeur / 2, debutY - 47);
    ctx.fillStyle = 'white';
    ctx.font = '15px Arial';
    ctx.fillText(main.octave === 3 ? 'Basse' : 'Mélodie',
        x + largeur / 2, debutY - 23);

    // les indices vont du grave (0) vers l'aigu (7), donc on inverse Y
    for (let i = 0; i < GAMME.length; i++) {
        const y = debutY + (GAMME.length - 1 - i) * hauteurBande;
        const noteCourante = main.indiceNote === i;
        ctx.fillStyle = noteCourante && main.pince ? main.couleur : '#141922d9';
        ctx.fillRect(x, y, largeur, hauteurBande);
        ctx.strokeStyle = noteCourante ? main.couleur : '#ffffff66';
        ctx.lineWidth = noteCourante ? 3 : 1;
        ctx.strokeRect(x, y, largeur, hauteurBande);
        const octave = i === GAMME.length - 1 ? main.octave + 1 : main.octave;
        ctx.font = noteCourante ? 'bold 20px Arial' : '18px Arial';
        ctx.fillStyle = noteCourante && main.pince ? '#111827' : '#ffffff';
        ctx.fillText(GAMME[i].nom + octave, x + largeur / 2, y + hauteurBande / 2);
    }

    // Un marqueur indique la hauteur lissée réellement utilisée pour la note.
    if (main.positionVerticaleLissee !== null) {
        const y = Math.max(LIMITE_HAUTE, Math.min(LIMITE_BASSE, main.positionVerticaleLissee)) * H;
        const gauche = x < W / 2;
        const bord = gauche ? x + largeur : x;
        const direction = gauche ? 1 : -1;
        ctx.fillStyle = main.couleur;
        ctx.beginPath();
        ctx.moveTo(bord, y);
        ctx.lineTo(bord + direction * 13, y - 7);
        ctx.lineTo(bord + direction * 13, y + 7);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = main.pince ? main.couleur : '#ffffff';
    ctx.font = 'bold 17px Arial';
    const statut = main.indiceNote === null ? 'Absente' : main.pince ? 'JOUE' : 'Silence';
    ctx.fillText(statut, x + largeur / 2, LIMITE_BASSE * H + 26);
    ctx.restore();
}

function dessinerEchelles() {
    dessinerEchelle(mains[0], 20);
    dessinerEchelle(mains[1], W - 20 - 124);
}

// Sécurité audio : si la caméra ou la boucle s'interrompt, ne pas laisser de note bloquée.
setInterval(() => {
    if (derniereImageTraitee !== null && performance.now() - derniereImageTraitee > 400) {
        couperInstruments();
    }
}, 100);

// Couper également le son si l'onglet est masqué ou si la vidéo s'arrête.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) couperInstruments();
});
video.addEventListener('pause', couperInstruments);
video.addEventListener('ended', couperInstruments);
video.addEventListener('error', couperInstruments);
window.addEventListener('pagehide', couperInstruments);

// Étape 9 : démarrer l'application avec un clic utilisateur.
const boutonDemarrer = document.getElementById('demarrer');

boutonDemarrer.addEventListener('click', async () => {
    boutonDemarrer.disabled = true;
    try {
        // Le contexte audio doit être créé ou relancé directement après un clic.
        await initialiserAudio();

        etat.textContent = 'Chargement du modèle…';
        detecteur = await chargerModele();
        etat.textContent = 'Démarrage de la caméra…';
        aspect = await demarrerCamera();
        // Conserver les proportions réelles et aligner la vidéo et le canvas.
        document.getElementById('scene').style.aspectRatio = String(aspect);
        for (const piste of video.srcObject.getVideoTracks()) {
            piste.addEventListener('ended', couperInstruments);
        }
        dernierTemps = null;
        nbImages = 0;
        etat.textContent = SIMULATION ? 'Simulation (une main)' : 'Caméra et audio actifs';
        video.requestVideoFrameCallback(boucle);
    } catch (err) {
        couperInstruments();
        if (video.srcObject) {
            video.srcObject.getTracks().forEach(piste => piste.stop());
            video.srcObject = null;
        }
        etat.textContent = 'Erreur : ' + err.message;
        console.error(err);
        boutonDemarrer.disabled = false;
    }
});

// Masquer l'image sans interrompre la lecture ni la détection.
document.getElementById('voirCamera').addEventListener('change', (e) => {
    video.style.opacity = e.target.checked ? '0.55' : '0';
});

// Les échelles sont visibles avant même le démarrage.
dessinerEchelles();
