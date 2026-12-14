import en from '../locales/en.json'
import hi from '../locales/hi.json'
import kn from '../locales/kn.json'

const messages = { en, hi, kn }
export const translate = (locale = 'en-IN') => {
  const dictionary = messages[locale.slice(0, 2)] ?? en
  return key => dictionary[key] ?? en[key] ?? key
}
