
let contexteAudio = null;
let sortieAudio = null;
const instruments = [];

const ATTAQUE = 0.02;
const RELACHE = 0.08;


function creerInstrument(type, frequence) {
    const oscillateur = new OscillatorNode(contexteAudio, {
        type: type,
        frequency: frequence
    });
    const enveloppe = new GainNode(contexteAudio, { gain: 0 });

    oscillateur.connect(enveloppe).connect(sortieAudio);
    oscillateur.start();

    return { oscillateur, enveloppe, joue: false, frequence };
}

export async function initialiserAudio() {
    if (contexteAudio === null) {
        contexteAudio = new AudioContext();
        sortieAudio = new GainNode(contexteAudio, { gain: 0.3 });
        sortieAudio.connect(contexteAudio.destination);

        instruments.push(creerInstrument('triangle', 130.815));
        instruments.push(creerInstrument('sine', 261.63));
    }
    if (contexteAudio.state === 'suspended') {
        await contexteAudio.resume();
    }
}

// appelée à chaque image mais n'agit que lorsque l'état ou la note change
export function majInstrument(indiceInstrument, doitJouer, frequence = null) {
    const instrument = instruments[indiceInstrument];
    if (!instrument) {
        return;
    }

    const temps = contexteAudio.currentTime;

    // changer la note sans recréer ni redémarrer l'oscillateur
    if (doitJouer && frequence !== instrument.frequence) {
        instrument.oscillateur.frequency.setValueAtTime(frequence, temps);
        instrument.frequence = frequence;
    }

    // pas de nouvelle rampe de volume si l'état n'a pas changé
    if (doitJouer === instrument.joue) {
        return;
    }

    const gain = instrument.enveloppe.gain;
    // annuler les rampes futures tout en gardant la valeur actuelle du gain
    gain.cancelAndHoldAtTime(temps);
    if (doitJouer) {
        gain.linearRampToValueAtTime(1, temps + ATTAQUE);
    } else {
        gain.linearRampToValueAtTime(0, temps + RELACHE);
    }
    instrument.joue = doitJouer;
}

export function couperInstruments() {
    for (let i = 0; i < instruments.length; i++) {
        majInstrument(i, false);
    }
}
