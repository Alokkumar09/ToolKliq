import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { TabKey, ToolDefinition } from '../types';

interface IconProps {
  color: string;
  size?: number;
}

/**
 * Rich, multi-layered 64x64 vector illustrations for all PDF tools, Image tools, and Exam presets.
 * Zero PNG bloat (0 KB added to APK) and razor-sharp at every Android DPI on both Dark & Light themes.
 * Each icon uses unique gradient IDs to prevent collisions inside Android's react-native-svg renderer.
 */
export const ToolIcon: React.FC<{ iconKey: ToolDefinition['iconKey'] } & IconProps> =
  React.memo(({ iconKey, size = 48 }) => {
    switch (iconKey) {
      /* ── PDF TOOLS ── */
      case 'pdf':
        // Photos to PDF: layered photo + green landscape + golden camera badge
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="p2p_doc" x1="28" y1="8" x2="54" y2="52" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#ECFDF5" />
                <Stop offset="1" stopColor="#A7F3D0" />
              </LinearGradient>
              <LinearGradient id="p2p_sky" x1="10" y1="16" x2="36" y2="42" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#60A5FA" />
                <Stop offset="1" stopColor="#BFDBFE" />
              </LinearGradient>
              <LinearGradient id="p2p_cam" x1="18" y1="34" x2="46" y2="56" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FBBF24" />
                <Stop offset="1" stopColor="#F59E0B" />
              </LinearGradient>
            </Defs>
            {/* Back green PDF sheet */}
            <Rect x="29" y="9" width="24" height="34" rx="4" fill="#6EE7B7" transform="rotate(6 41 26)" />
            <Rect x="27" y="10" width="24" height="34" rx="4" fill="url(#p2p_doc)" stroke="#10B981" strokeWidth="1.2" />
            <Path d="M31 35l6-8 5 6 4-4 4 6v5H31v-5Z" fill="#10B981" opacity={0.85} />
            <Circle cx="45" cy="19" r="3.2" fill="#FDE047" />
            {/* Front left sky photo card */}
            <G transform="rotate(-7 22 30)">
              <Rect x="9" y="16" width="27" height="24" rx="3.5" fill="#FFFFFF" />
              <Rect x="11.5" y="18.5" width="22" height="19" rx="2" fill="url(#p2p_sky)" />
              <Circle cx="17" cy="23.5" r="2.4" fill="#FEF08A" />
              <Path d="M11.5 34l6-6 4 4 4-3 8 5v3.5h-22V34Z" fill="#2563EB" opacity={0.78} />
            </G>
            {/* Camera body badge */}
            <Rect x="23" y="34" width="10" height="4" rx="1.6" fill="#6366F1" />
            <Rect x="16" y="37" width="26" height="18" rx="4.5" fill="url(#p2p_cam)" stroke="#D97706" strokeWidth="0.9" />
            <Rect x="16" y="42" width="26" height="9" fill="#6366F1" />
            <Circle cx="29" cy="46.5" r="6" fill="#1E1B4B" stroke="#E0E7FF" strokeWidth="1.8" />
            <Circle cx="29" cy="46.5" r="2.8" fill="#60A5FA" />
            <Circle cx="27.5" cy="45" r="1.1" fill="#FFFFFF" />
            <Circle cx="37.5" cy="40" r="1.4" fill="#FEF08A" />
          </Svg>
        );

      case 'merge':
        // Join PDFs: coral doc + amber doc joined by metallic link
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="mg_left" x1="8" y1="14" x2="30" y2="48" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FB7185" />
                <Stop offset="1" stopColor="#DC2626" />
              </LinearGradient>
              <LinearGradient id="mg_right" x1="34" y1="14" x2="56" y2="48" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FCD34D" />
                <Stop offset="1" stopColor="#EA580C" />
              </LinearGradient>
            </Defs>
            {/* Left red document */}
            <Rect x="9" y="18" width="21" height="31" rx="3.5" fill="#991B1B" opacity={0.35} />
            <Path d="M9 17.5A3.5 3.5 0 0 1 12.5 14H23l6 6v24.5a3.5 3.5 0 0 1-3.5 3.5h-13A3.5 3.5 0 0 1 9 44.5v-27Z" fill="url(#mg_left)" />
            <Path d="M23 14v4a2 2 0 0 0 2 2h4l-6-6Z" fill="#FECACA" />
            <Rect x="13.5" y="25" width="9" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.85} />
            <Rect x="13.5" y="30" width="11" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.7} />
            <Rect x="13.5" y="35" width="8" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.55} />
            {/* Right amber document */}
            <Rect x="34" y="18" width="21" height="31" rx="3.5" fill="#9A3412" opacity={0.35} />
            <Path d="M35 17.5A3.5 3.5 0 0 1 38.5 14H49l6 6v24.5a3.5 3.5 0 0 1-3.5 3.5h-13a3.5 3.5 0 0 1-3.5-3.5v-27Z" fill="url(#mg_right)" />
            <Path d="M49 14v4a2 2 0 0 0 2 2h4l-6-6Z" fill="#FEF3C7" />
            <Rect x="39.5" y="25" width="9" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.9} />
            <Rect x="39.5" y="30" width="11" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.75} />
            <Rect x="39.5" y="35" width="8" height="2.2" rx="1.1" fill="#FFFFFF" opacity={0.6} />
            {/* Center chain link badge */}
            <Circle cx="32" cy="31" r="8.5" fill="#0F172A" opacity={0.72} />
            <Rect x="24" y="27.5" width="16" height="7" rx="3.5" stroke="#E2E8F0" strokeWidth="2.4" fill="none" />
            <Path d="M29 31h6" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          </Svg>
        );

      case 'split':
        // Pick Pages: fanned sheets + yellow checklist page + scissors
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="sp_check" x1="30" y1="16" x2="54" y2="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FEF9C3" />
                <Stop offset="1" stopColor="#FDBA74" />
              </LinearGradient>
            </Defs>
            {/* Fanned back pages */}
            <Rect x="13" y="13" width="20" height="28" rx="3" fill="#94A3B8" transform="rotate(-12 23 27)" />
            <Rect x="19" y="11" width="20" height="28" rx="3" fill="#CBD5E1" transform="rotate(-4 29 25)" />
            <Rect x="24" y="12" width="20" height="28" rx="3" fill="#F1F5F9" />
            {/* Picked checklist page */}
            <G transform="rotate(8 42 35)">
              <Rect x="31" y="20" width="22" height="29" rx="3.5" fill="url(#sp_check)" stroke="#F59E0B" strokeWidth="1.1" />
              <Path d="M35 27l2 2 3.5-3.5M35 34l2 2 3.5-3.5M35 41l2 2 3.5-3.5" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <Rect x="42.5" y="26.5" width="7" height="2" rx="1" fill="#78350F" opacity={0.45} />
              <Rect x="42.5" y="33.5" width="7" height="2" rx="1" fill="#78350F" opacity={0.45} />
              <Rect x="42.5" y="40.5" width="5.5" height="2" rx="1" fill="#78350F" opacity={0.45} />
            </G>
            {/* Scissors */}
            <Path d="M18 46l12-12M21 49l13-11" stroke="#CBD5E1" strokeWidth="2.8" strokeLinecap="round" />
            <Circle cx="15" cy="49" r="4.5" stroke="#6366F1" strokeWidth="2.6" fill="#1E293B" />
            <Circle cx="23" cy="52" r="4.2" stroke="#818CF8" strokeWidth="2.5" fill="#1E293B" />
          </Svg>
        );

      case 'idcard':
        // ID Card Sheet: clean A4 sheet with front & back ID cards
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="id_sheet" x1="6" y1="13" x2="58" y2="51" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor="#CBD5E1" />
              </LinearGradient>
            </Defs>
            <Rect x="6" y="13" width="52" height="38" rx="4.5" fill="url(#id_sheet)" stroke="#64748B" strokeWidth="1" />
            {/* Top-left ID front */}
            <Rect x="10" y="17" width="20" height="13" rx="2" fill="#E0F2FE" stroke="#7DD3FC" strokeWidth="0.8" />
            <Circle cx="15" cy="22" r="2.3" fill="#0284C7" />
            <Path d="M12.5 27.5c.4-1.5 1.3-2.2 2.5-2.2s2.1.7 2.5 2.2" fill="#0284C7" />
            <Rect x="19.5" y="20" width="8" height="2" rx="1" fill="#0F172A" opacity={0.5} />
            <Rect x="19.5" y="24" width="6.5" height="1.8" rx="0.9" fill="#0F172A" opacity={0.3} />
            {/* Top-right ID front */}
            <Rect x="34" y="17" width="20" height="13" rx="2" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="0.8" />
            <Circle cx="39" cy="22" r="2.3" fill="#059669" />
            <Path d="M36.5 27.5c.4-1.5 1.3-2.2 2.5-2.2s2.1.7 2.5 2.2" fill="#059669" />
            <Rect x="43.5" y="20" width="8" height="2" rx="1" fill="#0F172A" opacity={0.5} />
            <Rect x="43.5" y="24" width="6.5" height="1.8" rx="0.9" fill="#0F172A" opacity={0.3} />
            {/* Bottom-left ID back */}
            <Rect x="10" y="34" width="20" height="13" rx="2" fill="#FFE4E6" stroke="#FDA4AF" strokeWidth="0.8" />
            <Circle cx="15" cy="39" r="2.3" fill="#E11D48" />
            <Path d="M12.5 44.5c.4-1.5 1.3-2.2 2.5-2.2s2.1.7 2.5 2.2" fill="#E11D48" />
            <Rect x="19.5" y="37" width="8" height="2" rx="1" fill="#0F172A" opacity={0.5} />
            <Rect x="19.5" y="41" width="6.5" height="1.8" rx="0.9" fill="#0F172A" opacity={0.3} />
            {/* Bottom-right barcode back */}
            <Rect x="34" y="34" width="20" height="13" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.8" />
            <Rect x="37" y="37" width="14" height="2.4" rx="0.8" fill="#3B82F6" />
            <Rect x="37" y="41.2" width="10" height="1.6" rx="0.8" fill="#64748B" />
            <Rect x="37" y="44" width="13" height="1.2" rx="0.6" fill="#94A3B8" />
          </Svg>
        );

      case 'pdf_compress':
        // Shrink PDF: white stacked doc + squeeze arrows + speed gauge
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="cp_doc" x1="20" y1="10" x2="44" y2="48" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor="#CBD5E1" />
              </LinearGradient>
            </Defs>
            {/* Back layers */}
            <Rect x="22" y="10" width="24" height="30" rx="3.5" fill="#94A3B8" opacity={0.6} />
            <Path d="M19 15.5A3.5 3.5 0 0 1 22.5 12H36l7 7v24.5a3.5 3.5 0 0 1-3.5 3.5h-17a3.5 3.5 0 0 1-3.5-3.5v-28Z" fill="url(#cp_doc)" />
            <Path d="M36 12v5a2 2 0 0 0 2 2h5l-7-7Z" fill="#94A3B8" opacity={0.55} />
            <Rect x="23.5" y="21" width="10" height="2.2" rx="1.1" fill="#64748B" opacity={0.65} />
            <Rect x="23.5" y="26" width="15" height="2.2" rx="1.1" fill="#94A3B8" opacity={0.55} />
            {/* Squeeze arrows */}
            <Path d="M7 28h9m0 0-3.5-3.5M16 28l-3.5 3.5" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M57 28h-9m0 0 3.5-3.5M48 28l3.5 3.5" stroke="#94A3B8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Speed gauge meter */}
            <Path d="M18 52a14 14 0 0 1 28 0Z" fill="#0F172A" stroke="#E2E8F0" strokeWidth="1.5" />
            <Path d="M21.5 50a10.5 10.5 0 0 1 6.8-9.5" stroke="#22C55E" strokeWidth="3.8" strokeLinecap="round" />
            <Path d="M29.8 39.8a10.5 10.5 0 0 1 6.2.5" stroke="#FACC15" strokeWidth="3.8" strokeLinecap="round" />
            <Path d="M38 41.8a10.5 10.5 0 0 1 4.5 8.2" stroke="#EF4444" strokeWidth="3.8" strokeLinecap="round" />
            <Path d="M32 50l5.5-5.5" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
            <Circle cx="32" cy="50" r="2.4" fill="#E2E8F0" />
          </Svg>
        );

      case 'pdf_jpg':
        // PDF to Image: doc + curved golden arrow + photo cards
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="p2i_sky" x1="34" y1="24" x2="56" y2="46" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#38BDF8" />
                <Stop offset="1" stopColor="#BAE6FD" />
              </LinearGradient>
            </Defs>
            {/* Back photo */}
            <Rect x="32" y="14" width="22" height="19" rx="3" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.2" />
            <Circle cx="47" cy="20" r="2.4" fill="#FFFFFF" />
            {/* Front PDF doc */}
            <G transform="rotate(-8 20 32)">
              <Rect x="9" y="18" width="23" height="29" rx="3.5" fill="#F8FAFC" />
              <Rect x="13" y="23" width="12" height="10" rx="2" fill="#EF4444" />
              <Path d="M13 36.5h15M13 40.5h11" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
            </G>
            {/* Front sky photo card */}
            <G transform="rotate(6 44 38)">
              <Rect x="33" y="25" width="23" height="22" rx="3.5" fill="#FFFFFF" />
              <Rect x="35.5" y="27.5" width="18" height="17" rx="2" fill="url(#p2i_sky)" />
              <Circle cx="49" cy="32" r="2.4" fill="#FEF08A" />
              <Path d="M35.5 41l5.5-5.5 3.5 3.5 4-4 5 6v3.5h-18V41Z" fill="#16A34A" />
            </G>
            {/* Curved golden arrow */}
            <Path d="M23 50c8 5 17 2 20-4" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <Path d="M38.5 47l5.2-1.8-.4 5.4" fill="#F59E0B" />
          </Svg>
        );

      case 'watermark':
        // Add Text Mark: crisp page + tilted emerald TEXT stamp + rubber stamp handle
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="wm_doc" x1="12" y1="10" x2="44" y2="52" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor="#CBD5E1" />
              </LinearGradient>
            </Defs>
            <Path d="M12 13.5A3.5 3.5 0 0 1 15.5 10H34l9 9v31.5a3.5 3.5 0 0 1-3.5 3.5h-24a3.5 3.5 0 0 1-3.5-3.5v-37Z" fill="url(#wm_doc)" />
            <Path d="M34 10v6a3 3 0 0 0 3 3h6l-9-9Z" fill="#94A3B8" opacity={0.6} />
            <Rect x="17" y="21" width="18" height="2.2" rx="1.1" fill="#94A3B8" opacity={0.45} />
            <Rect x="17" y="42" width="20" height="2.2" rx="1.1" fill="#94A3B8" opacity={0.45} />
            <Rect x="17" y="46.5" width="14" height="2.2" rx="1.1" fill="#94A3B8" opacity={0.35} />
            {/* Tilted emerald TEXT stamp */}
            <G transform="rotate(-12 27 32)">
              <Rect x="13" y="26.5" width="28" height="11" rx="2.5" fill="#D1FAE5" stroke="#059669" strokeWidth="1.8" />
              <SvgText x="27" y="35" fill="#047857" fontSize="8.5" fontWeight="900" textAnchor="middle">
                TEXT
              </SvgText>
            </G>
            {/* Rubber stamp handle */}
            <G transform="rotate(34 45 43)">
              <Rect x="34" y="45" width="20" height="4.5" rx="2" fill="#F59E0B" />
              <Rect x="36" y="42.5" width="16" height="3" rx="1.2" fill="#1E293B" />
              <Path d="M41 42.5V35a3 3 0 0 1 6 0v7.5" fill="#334155" />
              <Circle cx="44" cy="31" r="4.5" fill="#475569" />
            </G>
          </Svg>
        );

      case 'rotate':
        // Turn Pages: turning 3D sheet + crisp curved arrow
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="rt_page" x1="12" y1="14" x2="34" y2="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#F8FAFC" />
                <Stop offset="1" stopColor="#CBD5E1" />
              </LinearGradient>
              <LinearGradient id="rt_curl" x1="28" y1="10" x2="46" y2="52" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor="#94A3B8" />
              </LinearGradient>
            </Defs>
            {/* Flat left page */}
            <Rect x="13" y="15" width="22" height="34" rx="3" fill="url(#rt_page)" />
            <Rect x="17" y="21" width="6" height="7" rx="1" fill="#64748B" opacity={0.45} />
            <Rect x="17" y="32" width="13" height="2" rx="1" fill="#64748B" opacity={0.45} />
            <Rect x="17" y="36.5" width="11" height="2" rx="1" fill="#64748B" opacity={0.38} />
            <Rect x="17" y="41" width="13" height="2" rx="1" fill="#64748B" opacity={0.3} />
            {/* Turning page */}
            <Path d="M31 15c6-3 11-2 11 0v32c0-2-5-3-11 0V15Z" fill="url(#rt_curl)" stroke="#94A3B8" strokeWidth="1" />
            {/* Rotation arrow */}
            <Path d="M45 24c8 3 9 14 1 18-3 1.5-6.5 1.8-9.5 1" stroke="#E2E8F0" strokeWidth="3.2" strokeLinecap="round" fill="none" />
            <Path d="M44.5 19.5l-1 6.5 6-.8" fill="#E2E8F0" />
          </Svg>
        );

      case 'pagenum':
        // Page Numbers: 3 fanned pages with crisp 1 / 2 / 3 circles
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            {/* Sheet 1 (left) */}
            <Rect x="9" y="13" width="20" height="30" rx="3" fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="0.9" />
            <Rect x="13" y="19" width="12" height="2" rx="1" fill="#94A3B8" />
            <Rect x="13" y="23.5" width="9" height="2" rx="1" fill="#94A3B8" opacity={0.7} />
            <Rect x="13" y="28" width="11" height="2" rx="1" fill="#94A3B8" opacity={0.5} />
            <Circle cx="26" cy="40" r="5" fill="#475569" stroke="#E2E8F0" strokeWidth="1.2" />
            <SvgText x="26" y="42.8" fill="#FFFFFF" fontSize="7.2" fontWeight="800" textAnchor="middle">1</SvgText>
            {/* Sheet 2 (middle) */}
            <Rect x="22" y="17" width="20" height="30" rx="3" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.9" />
            <Rect x="26" y="23" width="12" height="2" rx="1" fill="#94A3B8" />
            <Rect x="26" y="27.5" width="10" height="2" rx="1" fill="#94A3B8" opacity={0.7} />
            <Rect x="26" y="32" width="11" height="2" rx="1" fill="#94A3B8" opacity={0.5} />
            <Circle cx="39" cy="44" r="5" fill="#334155" stroke="#E2E8F0" strokeWidth="1.2" />
            <SvgText x="39" y="46.8" fill="#FFFFFF" fontSize="7.2" fontWeight="800" textAnchor="middle">2</SvgText>
            {/* Sheet 3 (right) */}
            <Rect x="35" y="21" width="20" height="30" rx="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.9" />
            <Rect x="39" y="27" width="12" height="2" rx="1" fill="#94A3B8" />
            <Rect x="39" y="31.5" width="9" height="2" rx="1" fill="#94A3B8" opacity={0.7} />
            <Rect x="39" y="36" width="11" height="2" rx="1" fill="#94A3B8" opacity={0.5} />
            <Circle cx="52" cy="48" r="5.2" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.2" />
            <SvgText x="52" y="50.8" fill="#FFFFFF" fontSize="7.2" fontWeight="800" textAnchor="middle">3</SvgText>
          </Svg>
        );

      case 'crop':
        // Trim Margins: glowing cyan dashed frame + page + teal scissors
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="13" y="10" width="32" height="42" rx="4" fill="#2DD4BF" opacity={0.18} />
            <Rect x="16" y="13" width="26" height="36" rx="3" fill="#F8FAFC" />
            <Rect x="20" y="19" width="7" height="8" rx="1" fill="#94A3B8" opacity={0.55} />
            <Rect x="20" y="31" width="16" height="2" rx="1" fill="#94A3B8" opacity={0.55} />
            <Rect x="20" y="35.5" width="13" height="2" rx="1" fill="#94A3B8" opacity={0.45} />
            <Rect x="20" y="40" width="15" height="2" rx="1" fill="#94A3B8" opacity={0.35} />
            {/* Dashed crop frame */}
            <Rect x="15" y="12" width="28" height="38" rx="3.5" stroke="#2DD4BF" strokeWidth="2.4" strokeDasharray="4.5 3" fill="none" />
            {/* Teal scissors */}
            <Path d="M40 42l6-14M44 43l9-10" stroke="#CBD5E1" strokeWidth="2.6" strokeLinecap="round" />
            <Circle cx="38" cy="48" r="4.5" stroke="#2DD4BF" strokeWidth="2.5" fill="#0F172A" />
            <Circle cx="48" cy="50" r="4.5" stroke="#5EEAD4" strokeWidth="2.5" fill="#0F172A" />
          </Svg>
        );

      case 'organize':
        // Reorder Pages: 3 colorful tilted cards (1 blue, 3 red, 2 amber) + curved arrows
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="og_b" x1="8" y1="20" x2="26" y2="46" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#38BDF8" />
                <Stop offset="1" stopColor="#2563EB" />
              </LinearGradient>
              <LinearGradient id="og_r" x1="22" y1="12" x2="40" y2="38" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FB7185" />
                <Stop offset="1" stopColor="#DC2626" />
              </LinearGradient>
              <LinearGradient id="og_y" x1="34" y1="26" x2="54" y2="52" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FDE047" />
                <Stop offset="1" stopColor="#EA580C" />
              </LinearGradient>
            </Defs>
            {/* Card 1 (blue) */}
            <G transform="rotate(-12 18 32)">
              <Path d="M10 21a3 3 0 0 1 3-3h9l4 4v18a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V21Z" fill="url(#og_b)" />
              <SvgText x="18" y="36" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle">1</SvgText>
            </G>
            {/* Card 3 (red) */}
            <G transform="rotate(-2 32 24)">
              <Path d="M24 13a3 3 0 0 1 3-3h9l4 4v18a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3V13Z" fill="url(#og_r)" />
              <SvgText x="32" y="28" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle">3</SvgText>
            </G>
            {/* Card 2 (amber) */}
            <G transform="rotate(14 44 39)">
              <Path d="M36 28a3 3 0 0 1 3-3h9l4 4v18a3 3 0 0 1-3 3H39a3 3 0 0 1-3-3V28Z" fill="url(#og_y)" />
              <SvgText x="44" y="43" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle">2</SvgText>
            </G>
            {/* Curved swap arrows */}
            <Path d="M44 16c5 1 8 5 7 9" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <Path d="M47 23l4 3.5 3.5-4.2" fill="#F59E0B" />
            <Path d="M21 51c4 3 10 3 14-1" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <Path d="M23 48l-4 2 2.5 4" fill="#38BDF8" />
          </Svg>
        );

      /* ── IMAGE TOOLS ── */
      case 'compress':
        // Shrink to KB: emerald photo card squeezed by arrows + KB badge
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="im_cmp" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#34D399" />
                <Stop offset="1" stopColor="#059669" />
              </LinearGradient>
            </Defs>
            <Rect x="16" y="14" width="32" height="36" rx="6" fill="url(#im_cmp)" />
            <Circle cx="26" cy="24" r="3.5" fill="#FEF08A" />
            <Path d="M18 40l8-8 6 6 5-5 9 9v3a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3v-5Z" fill="#064E3B" opacity={0.5} />
            <Rect x="22" y="42" width="20" height="11" rx="5.5" fill="#0F172A" stroke="#6EE7B7" strokeWidth="1.2" />
            <SvgText x="32" y="50" fill="#6EE7B7" fontSize="7.4" fontWeight="900" textAnchor="middle">KB</SvgText>
            <Path d="M6 31h7m0 0-3-3m3 3-3 3M58 31h-7m0 0 3-3m-3 3 3 3" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );

      case 'resize':
        // Resize Photo: sky frame + dashed inner box + diagonal expand arrow
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="im_rsz" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#38BDF8" />
                <Stop offset="1" stopColor="#0284C7" />
              </LinearGradient>
            </Defs>
            <Rect x="10" y="10" width="44" height="44" rx="8" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.2" strokeDasharray="5 3" />
            <Rect x="14" y="28" width="24" height="22" rx="4.5" fill="url(#im_rsz)" />
            <Circle cx="21" cy="35" r="2.6" fill="#FEF08A" />
            <Path d="M14 45l6-5.5 4 3.5 5-4.5 9 6.5v2a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3v-2Z" fill="#0C4A6E" opacity={0.6} />
            <Path d="M36 28L49 15m0 0h-8m8 0v8" stroke="#F8FAFC" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );

      case 'convert':
        // Change Format: overlapping JPG (coral) & PNG (violet) with dual arrows
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="cv_a" x1="8" y1="14" x2="36" y2="38" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#FBBF24" />
                <Stop offset="1" stopColor="#EA580C" />
              </LinearGradient>
              <LinearGradient id="cv_b" x1="28" y1="28" x2="56" y2="52" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#A78BFA" />
                <Stop offset="1" stopColor="#6D28D9" />
              </LinearGradient>
            </Defs>
            <Rect x="8" y="13" width="29" height="22" rx="5" fill="url(#cv_a)" />
            <SvgText x="22.5" y="27.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle">JPG</SvgText>
            <Rect x="27" y="29" width="29" height="22" rx="5" fill="url(#cv_b)" />
            <SvgText x="41.5" y="43.5" fill="#FFFFFF" fontSize="9" fontWeight="900" textAnchor="middle">PNG</SvgText>
            <Path d="M41 16h7a4 4 0 0 1 4 4v5m0 0-3-3m3 3 3-3" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M23 48h-7a4 4 0 0 1-4-4v-5m0 0 3 3m-3-3-3 3" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        );

      case 'long_image':
        // Long Photo: 3 stacked colorful photo tiles joined vertically
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="17" y="6" width="30" height="52" rx="5.5" fill="#FFFFFF" />
            {/* Top tile */}
            <Rect x="20" y="9" width="24" height="14" rx="2.5" fill="#38BDF8" />
            <Circle cx="26" cy="14" r="2.2" fill="#FEF08A" />
            <Path d="M20 21l6-5 4 4 5-4 9 5v2H20v-2Z" fill="#0369A1" opacity={0.75} />
            {/* Middle tile */}
            <Rect x="20" y="25" width="24" height="14" rx="2.5" fill="#FB923C" />
            <Circle cx="38" cy="30" r="2.2" fill="#FEF08A" />
            <Path d="M20 37l7-6 5 5 4-3 8 4v2H20v-2Z" fill="#C2410C" opacity={0.7} />
            {/* Bottom tile */}
            <Rect x="20" y="41" width="24" height="14" rx="2.5" fill="#34D399" />
            <Circle cx="26" cy="46" r="2.2" fill="#FEF9C3" />
            <Path d="M20 53l7-5 4 4 5-4 8 5v2H20v-2Z" fill="#047857" opacity={0.75} />
          </Svg>
        );

      case 'batch':
        // Convert Many: stacked photos + golden ZIP badge
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="10" y="10" width="28" height="28" rx="5" fill="#38BDF8" transform="rotate(-10 24 24)" />
            <Rect x="22" y="13" width="28" height="28" rx="5" fill="#FB7185" transform="rotate(8 36 27)" />
            <Rect x="16" y="19" width="32" height="26" rx="5" fill="#2DD4BF" stroke="#FFFFFF" strokeWidth="1.6" />
            <Circle cx="25" cy="27" r="2.8" fill="#FEF08A" />
            <Path d="M18 41l7-7 5 5 5-4 11 6v2a2 2 0 0 1-2 2H20a2 2 0 0 1-2-2v-2Z" fill="#0F766E" opacity={0.75} />
            <Rect x="20" y="40" width="24" height="14" rx="4" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.4" />
            <SvgText x="32" y="50.5" fill="#FFFFFF" fontSize="8.8" fontWeight="900" textAnchor="middle">ZIP</SvgText>
          </Svg>
        );

      /* ── EXAM PRESET ICONS ── */
      case 'signature':
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="6" y="12" width="52" height="40" rx="9" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.2" />
            <Path
              d="M14 40c4-11 8-17 11-17 3 0 1 15 4 15 3 0 5-8 8-8 2.5 0 3 6 6.5 6 2.5 0 4.5-1.5 6.5-3.5"
              stroke="#B45309"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d="M14 45.5h36" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" opacity={0.5} />
          </Svg>
        );

      case 'passport':
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="12" y="6" width="40" height="52" rx="7" fill="#6366F1" />
            <Rect x="16" y="11" width="32" height="42" rx="4" fill="#EEF2FF" />
            <Circle cx="32" cy="25" r="8" fill="#4F46E5" />
            <Path d="M20 45c2-7 6.5-10 12-10s10 3 12 10" fill="#6366F1" />
          </Svg>
        );

      case 'thumb':
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="8" y="8" width="48" height="48" rx="12" fill="#CCFBF1" stroke="#14B8A6" strokeWidth="2" />
            <Path
              d="M20 28a12 12 0 0 1 24 0v8M26 28a6 6 0 0 1 12 0v12M16 36v4a16 16 0 0 0 32 0v-4M32 32v10"
              stroke="#0F766E"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </Svg>
        );

      case 'stamp':
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Rect x="12" y="6" width="40" height="52" rx="6" fill="#FFEDD5" stroke="#EA580C" strokeWidth="2.2" />
            <Rect x="16" y="10" width="32" height="28" rx="3" fill="#FED7AA" />
            <Circle cx="32" cy="21" r="6.5" fill="#EA580C" />
            <Path d="M21 37c1.5-5.5 5.5-8 11-8s9.5 2.5 11 8" fill="#EA580C" />
            <Rect x="14" y="40" width="36" height="15" rx="2.5" fill="#FFFFFF" />
            <Rect x="20" y="44" width="24" height="3" rx="1.5" fill="#1E293B" />
            <Rect x="23" y="49.5" width="18" height="2.4" rx="1.2" fill="#64748B" />
          </Svg>
        );

      case 'photo':
      default:
        return (
          <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
            <Defs>
              <LinearGradient id="ph_bg" x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor="#34D399" />
                <Stop offset="1" stopColor="#0284C7" />
              </LinearGradient>
            </Defs>
            <Rect x="8" y="10" width="48" height="44" rx="9" fill="url(#ph_bg)" />
            <Circle cx="23" cy="24" r="5.2" fill="#FEF08A" />
            <Path d="M10 46l13-13 8 8 10-10 13 15v2a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6v-2Z" fill="#064E3B" opacity={0.55} />
          </Svg>
        );
    }
  });

export const TabIcon: React.FC<{ tab: TabKey } & IconProps> = React.memo(
  ({ tab, color, size = 22 }) => {
    switch (tab) {
      case 'history':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={2} />
            <Path
              d="M12 7.5V12l3 2"
              stroke={color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'settings':
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth={2} />
            <Path
              d="M19.4 15a1.6 1.6 0 0 0 .32 1.76l.06.06a1.9 1.9 0 1 1-2.69 2.69l-.06-.06a1.6 1.6 0 0 0-1.76-.32 1.6 1.6 0 0 0-.97 1.46V21a1.9 1.9 0 1 1-3.8 0v-.09a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.76.32l-.06.06a1.9 1.9 0 1 1-2.69-2.69l.06-.06a1.6 1.6 0 0 0 .32-1.76 1.6 1.6 0 0 0-1.46-.97H3a1.9 1.9 0 1 1 0-3.8h.09a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.76l-.06-.06a1.9 1.9 0 1 1 2.69-2.69l.06.06a1.6 1.6 0 0 0 1.76.32h.08a1.6 1.6 0 0 0 .97-1.46V3a1.9 1.9 0 1 1 3.8 0v.09a1.6 1.6 0 0 0 .97 1.46 1.6 1.6 0 0 0 1.76-.32l.06-.06a1.9 1.9 0 1 1 2.69 2.69l-.06.06a1.6 1.6 0 0 0-.32 1.76v.08a1.6 1.6 0 0 0 1.46.97H21a1.9 1.9 0 1 1 0 3.8h-.09a1.6 1.6 0 0 0-1.46.97Z"
              stroke={color}
              strokeWidth={1.6}
            />
          </Svg>
        );
      case 'tools':
      default:
        return (
          <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
            <Rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" stroke={color} strokeWidth={2} />
            <Rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" stroke={color} strokeWidth={2} />
            <Rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" stroke={color} strokeWidth={2} />
            <Rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2" stroke={color} strokeWidth={2} />
          </Svg>
        );
    }
  },
);

export const BackIcon: React.FC<IconProps> = React.memo(({ color, size = 22 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15 5l-7 7 7 7"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
));

export const SearchIcon: React.FC<IconProps> = React.memo(({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="11" cy="11" r="6.8" stroke={color} strokeWidth={2} />
    <Path d="M20 20l-4-4" stroke={color} strokeWidth={2} strokeLinecap="round" />
  </Svg>
));

export const ShieldOfflineIcon: React.FC<IconProps> = React.memo(({ color, size = 16 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3l7.5 3.2v5.4c0 4.6-3.2 8.4-7.5 9.4-4.3-1-7.5-4.8-7.5-9.4V6.2L12 3Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Path
      d="M8.8 12.2l2.2 2.2 4.4-4.6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
));

export const ChevronRightIcon: React.FC<IconProps> = React.memo(({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 6l6 6-6 6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
));

export const CameraIcon: React.FC<IconProps> = React.memo(({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 8.5A2 2 0 0 1 6 6.5h2l1.4-2h5.2L16 6.5h2a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={12.8} r={3.3} stroke={color} strokeWidth={1.9} />
  </Svg>
));

export const FolderIcon: React.FC<IconProps> = React.memo(({ color, size = 18 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9.5Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    />
  </Svg>
));
