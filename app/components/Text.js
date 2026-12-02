import { Text as RNText } from 'react-native'
import { font } from '../lib/ui'

// Drop-in Text that defaults to the app font (explicit style wins).
export function Text ({ style, ...rest }) {
  return <RNText {...rest} style={[{ fontFamily: font }, style]} />
}
