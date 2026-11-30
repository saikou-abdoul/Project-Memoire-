import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { Wallet, Demandes } from '../api';
import { useAuth } from './AuthContext';

const CitoyenContext = createContext(null);

export function CitoyenProvider({ children }) {
  const { updateUser } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [demandes, setDemandes] = useState([]);
  const [catalogue, setCatalogue] = useState([]);

  const chargerWallet = useCallback(async () => {
    const { ok, data } = await Wallet.get();
    if (!ok) return;
    setWallet(data.wallet);
    // Resynchronise la session avec les données fraîches de l'API
    const p = data.wallet?.profil;
    if (p) {
      updateUser({
        nom: p.nom, prenom: p.prenom, telephone: p.telephone,
        email: p.email, uin: p.uin, did: p.did,
      });
    }
  }, [updateUser]);

  const chargerDemandes = useCallback(async () => {
    const { ok, data } = await Demandes.mesDemandes();
    setDemandes(ok && data.demandes ? data.demandes : []);
  }, []);

  const chargerCatalogue = useCallback(async () => {
    const { ok, data } = await Demandes.getCatalogue();
    if (ok) setCatalogue(data.services || []);
  }, []);

  useEffect(() => {
    chargerWallet();
    chargerDemandes();
    chargerCatalogue();
  }, [chargerWallet, chargerDemandes, chargerCatalogue]);

  return (
    <CitoyenContext.Provider
      value={{ wallet, demandes, catalogue, setWallet, chargerWallet, chargerDemandes, chargerCatalogue }}
    >
      {children}
    </CitoyenContext.Provider>
  );
}

// Hors CitoyenProvider (ex. la fiche service publique, avant connexion) :
// des valeurs neutres plutôt qu'une exception — ce cas n'est pas une
// erreur de programmation, juste un composant partagé entre un espace
// protégé et une page publique qui n'a pas ce contexte à offrir.
const SANS_PROVIDER = {
  wallet: null, demandes: [], catalogue: [],
  setWallet: () => {}, chargerWallet: async () => {},
  chargerDemandes: async () => {}, chargerCatalogue: async () => {},
};

export function useCitoyen() {
  const ctx = useContext(CitoyenContext);
  return ctx || SANS_PROVIDER;
}
