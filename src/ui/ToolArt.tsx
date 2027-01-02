import React from 'react';
import { Image, View, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Equipment } from '../logic/types';

/** poze pentru unelte (pe fundal alb); cele fără poză încă rămân desenate */
const PHOTO: Partial<Record<Equipment, ImageSourcePropType>> = {
  airfryer: require('../../assets/unelte/airfryer.jpg'),
};

/** uneltele, desenate în același stil: forme pline, câteva culori, așezate pe raft */
export function ToolArt({ name, on, size = 118 }: { name: Equipment; on: boolean; size?: number }) {
  const photo = PHOTO[name];
  if (photo) {
    // rotundă ca o farfurie; ce n-ai stă gri și șters
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Image source={photo} style={[{ width: size * 0.8, height: size * 0.8 }, !on && { opacity: 0.35, filter: [{ grayscale: 1 }] }]} resizeMode="contain" accessible={false} />
      </View>
    );
  }
  const gray = (h: string) => {
    const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const l = Math.round(150 + ((0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]) / 255) * 75).toString(16);
    return `#${l}${l}${l}`;
  };
  const c = (h: string) => (on ? h : gray(h));
  const RED = c('#D8332A'), DARK = c('#2B3350'), CREAM = c('#F4F1E6'), YEL = c('#FFC928'), BLUE = c('#1B4ABE'), GRN = c('#2F8F5B'), PURP = c('#5B2A86'), ORG = c('#F0822B'), STEEL = c('#8A93AD');
  const art: Record<Equipment, React.ReactNode> = {
    plita: <><Rect x={10} y={78} width={108} height={46} rx={6} fill={DARK} /><Circle cx={34} cy={101} r={7} fill={CREAM} /><Circle cx={64} cy={101} r={7} fill={CREAM} /><Circle cx={94} cy={101} r={7} fill={CREAM} /><Path d="M34 40h60v32a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6z" fill={RED} /><Path d="M20 48h14v8H20zM94 48h14v8H94z" fill={c('#A3211A')} /><Rect x={30} y={32} width={68} height={9} rx={4} fill={CREAM} /><Circle cx={64} cy={27} r={6} fill={DARK} /></>,
    cuptor: <><Rect x={16} y={20} width={96} height={104} rx={8} fill={CREAM} /><Circle cx={34} cy={36} r={6} fill={RED} /><Circle cx={54} cy={36} r={6} fill={RED} /><Rect x={72} y={30} width={28} height={12} rx={3} fill={DARK} /><Rect x={26} y={54} width={76} height={6} rx={3} fill={STEEL} /><Rect x={26} y={66} width={76} height={46} rx={6} fill={DARK} /><Path d="M40 102c0-16 48-16 48 0z" fill={c('#F0A12B')} /><Rect x={34} y={101} width={60} height={5} rx={2} fill={STEEL} /></>,
    microunde: <><Rect x={6} y={50} width={116} height={74} rx={8} fill={BLUE} /><Rect x={16} y={60} width={70} height={54} rx={5} fill={c('#0E1C4D')} /><Path d="M32 92h38c0 12-8 16-19 16s-19-4-19-16z" fill={YEL} /><Rect x={94} y={60} width={20} height={12} rx={2} fill={c('#BFE3F2')} /><Circle cx={104} cy={86} r={6} fill={CREAM} /><Circle cx={104} cy={104} r={6} fill={CREAM} /></>,
    airfryer: <><Path d="M28 52c0-24 72-24 72 0l6 64a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z" fill={GRN} /><Circle cx={64} cy={54} r={12} fill={CREAM} /><Path d="M64 54V45" stroke={c('#1C5E3A')} strokeWidth={4} strokeLinecap="round" /><Rect x={26} y={78} width={76} height={32} rx={5} fill={c('#1C5E3A')} /><Rect x={48} y={86} width={32} height={12} rx={6} fill={CREAM} /></>,
    blender: <><Path d="M38 28h52l-8 58H46z" fill={c('#DDE6F5')} /><Path d="M41 50h46l-5 36H46z" fill={c('#E8457A')} /><Rect x={34} y={18} width={60} height={11} rx={4} fill={PURP} /><Path d="M44 86h40l8 38H36z" fill={PURP} /><Circle cx={64} cy={106} r={8} fill={YEL} /></>,
    mixer: <><Path d="M22 46a18 18 0 0 1 18-18h54a14 14 0 0 1 0 28H40a18 18 0 0 1-18-10z" fill={RED} /><Path d="M96 50h14v58H96z" fill={c('#A3211A')} /><Rect x={24} y={108} width={92} height={16} rx={6} fill={RED} /><Path d="M46 56v18" stroke={STEEL} strokeWidth={6} /><Path d="M24 74h48c0 22-8 34-24 34S24 96 24 74z" fill={CREAM} /><Circle cx={92} cy={42} r={5} fill={CREAM} /></>,
    robot: <><Path d="M40 34h52l-5 44H45z" fill={c('#DDE6F5')} /><Rect x={36} y={26} width={60} height={9} rx={4} fill={DARK} /><Rect x={56} y={12} width={20} height={15} rx={3} fill={DARK} /><Path d="M46 58h40l-2 20H48z" fill={ORG} /><Path d="M30 78h72l6 46H24z" fill={CREAM} /><Circle cx={50} cy={102} r={8} fill={BLUE} /><Rect x={68} y={96} width={26} height={12} rx={4} fill={DARK} /></>,
    multicooker: <><Path d="M18 62h92v46a16 16 0 0 1-16 16H34a16 16 0 0 1-16-16z" fill={ORG} /><Path d="M22 58c4-30 80-30 84 0z" fill={CREAM} /><Rect x={54} y={24} width={20} height={10} rx={5} fill={DARK} /><Rect x={44} y={82} width={40} height={24} rx={5} fill={DARK} /><Circle cx={56} cy={94} r={4} fill={YEL} /><Circle cx={72} cy={94} r={4} fill={CREAM} /></>,
    grill: <><Path d="M14 76h100v30a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z" fill={DARK} /><Path d="M18 72l14-34h64l14 34z" fill={STEEL} /><Rect x={48} y={28} width={32} height={10} rx={5} fill={RED} /><Rect x={14} y={72} width={100} height={6} fill={RED} /><Circle cx={92} cy={98} r={6} fill={YEL} /><Rect x={24} y={116} width={12} height={8} fill={c('#1A2036')} /><Rect x={92} y={116} width={12} height={8} fill={c('#1A2036')} /></>,
    toaster: <><Path d="M34 46a12 12 0 0 1 12-14h10a12 12 0 0 1 10 14v24H34zM68 46a12 12 0 0 1 10-14h6a12 12 0 0 1 12 14v24H68z" fill={c('#E3A24E')} /><Path d="M14 72a14 14 0 0 1 14-14h72a14 14 0 0 1 14 14v40a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z" fill={BLUE} /><Rect x={106} y={76} width={14} height={8} rx={4} fill={CREAM} /><Circle cx={36} cy={98} r={8} fill={YEL} /><Rect x={54} y={94} width={40} height={6} rx={3} fill={CREAM} /></>,
  };
  return <Svg width={size} height={(size * 124) / 128} viewBox="0 0 128 124">{art[name]}</Svg>;
}
