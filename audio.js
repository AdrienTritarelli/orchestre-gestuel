let contexteAudio = null;
const instruments = [];

const ATTAQUE = 0.02;
const RELACHE = 0.08;

function creerInstrument(type, frequence, sortieAudio) {
    const oscillateur = new OscillatorNode(contexteAudio, {
        type: type,
        frequency: frequence
    });
    const enveloppe = new GainNode(contexteAudio, { gain: 0 });

    oscillateur.connect(enveloppe).connect(sortieAudio);
    oscillateur.start();

    return { oscillateur, enveloppe, joue: false, frequence };
}

// permet de créer le contexte audio et les 2 instruemnts
// appeler quand on appuie sur démarrer
export async function initialiserAudio() {
    if (contexteAudio === null) {
        contexteAudio = new AudioContext();
        const sortieAudio = new GainNode(contexteAudio, { gain: 0.3 });
        sortieAudio.connect(contexteAudio.destination);

        instruments.push(creerInstrument('square', 130.815, sortieAudio));
        instruments.push(creerInstrument('sawtooth', 261.63, sortieAudio));
    }

    if (contexteAudio.state === 'suspended') {
        await contexteAudio.resume();
    }
}

// reçoit l'indice de l'instrument, son état et la fréquence à jouer
export function majInstrument(indiceInstrument, doitJouer, frequence = null) {
    const instrument = instruments[indiceInstrument];
    const temps = contexteAudio.currentTime;

    if (doitJouer && frequence !== instrument.frequence) {
        instrument.oscillateur.frequency.setValueAtTime(frequence, temps);
        instrument.frequence = frequence;
    }

    if (doitJouer === instrument.joue) {
        return;
    }

    const gain = instrument.enveloppe.gain;
    gain.cancelAndHoldAtTime(temps);
    gain.linearRampToValueAtTime(
        doitJouer ? 1 : 0,
        temps + (doitJouer ? ATTAQUE : RELACHE)
    );

    instrument.joue = doitJouer;
}