// Arma secreta: a palavra digitada em "Entrar por código" a libera neste navegador.
import { WEAPONS } from './config.js';

// Um código de sala tem 5 caracteres: a palavra nunca colide com um deles.
const SECRET_WEAPON_CODE = 'LASERCAOS';

export const SECRET_UNLOCKED_MESSAGE = 'Arma secreta liberada: Raio do Caos';

export const isSecretWeaponCode = (typed) => typed.trim().toUpperCase() === SECRET_WEAPON_CODE;

export const isHiddenWeapon = (weaponId, unlocked) => Boolean(WEAPONS[weaponId]?.secret) && !unlocked;
