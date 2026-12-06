/*
 * Ce pune planul implicit: feluri pe care le recunoști după nume. Rețetele de mai jos rămân în aplicație
 * (le găsești la Rețete), dar intră în plan doar dacă alegi bucătăria lor. Lista e făcută de mână, rețetă cu rețetă.
 */
export const NOT_FAMILIAR = new Set<string>(["burger_kofta_pita", "er_lahmacun", "er_pastitsio", "fasole_usturoi_lamaie", "koshari", "linte_tahini", "ll_galuste_slovacesti_reteta_traditionala_a", "ll_salata_mimoza_reteta_festiva_de_salata_i", "ll_salata_panzanella_salata_italiana_de_ros", "ll_salata_tabbouleh_cu_sau_fara_bulgur_cu_v", "mdb_52767", "mdb_52769", "mdb_52786", "mdb_52804", "mdb_52817", "mdb_52836", "mdb_52838", "mdb_52840", "mdb_52859", "mdb_52862", "mdb_52878", "mdb_52880", "mdb_52881", "mdb_52884", "mdb_52886", "mdb_52888", "mdb_52889", "mdb_52898", "mdb_52899", "mdb_52906", "mdb_52911", "mdb_52924", "mdb_52926", "mdb_52933", "mdb_52939", "mdb_52942", "mdb_52967", "mdb_52979", "mdb_52987", "mdb_52988", "mdb_52991", "mdb_52992", "mdb_53005", "mdb_53017", "mdb_53029", "mdb_53035", "mdb_53036", "mdb_53040", "mdb_53042", "mdb_53043", "mdb_53045", "mdb_53046", "mdb_53052", "mdb_53056", "mdb_53063", "mdb_53093", "mdb_53098", "mdb_53102", "mdb_53103", "mdb_53104", "mdb_53109", "mdb_53116", "mdb_53117", "mdb_53119", "mdb_53122", "mdb_53123", "mdb_53124", "mdb_53127", "mdb_53128", "mdb_53129", "mdb_53130", "mdb_53131", "mdb_53133", "mdb_53148", "mdb_53149", "mdb_53154", "mdb_53162", "mdb_53163", "mdb_53165", "mdb_53169", "mdb_53170", "mdb_53171", "mdb_53174", "mdb_53181", "mdb_53183", "mdb_53186", "mdb_53221", "mdb_53225", "mdb_53253", "mdb_53260", "mdb_53274", "mdb_53276", "mdb_53277", "mdb_53278", "mdb_53292", "mdb_53314", "mdb_53324", "mdb_53335", "mdb_53336", "mdb_53340", "mdb_53341", "mdb_53342", "mdb_53343", "mdb_53350", "mdb_53381", "mdb_53382", "mdb_53385", "mdb_53387", "mdb_53391", "mdb_53392", "mdb_53393", "mdb_53394", "mdb_53395", "mdb_53404", "mdb_53405", "mdb_53407", "mdb_53409", "mdb_53410", "mdb_53414", "mdb_53445", "mdb_53459", "mdb_53463", "mdb_53464", "mdb_53466", "mdb_53467", "mdb_53470", "mdb_53485", "mdb_53517", "mdb_53519", "mdb_53520", "mdb_53551", "pita_falafel", "pui_piri_piri", "salata_cuscus_vinete", "tajine_miel", "tajine_pui_cartofi_dulci", "ut_anzac_biscuits", "ut_bacalhau_a_bras", "ut_ballokume", "ut_begova_corba", "ut_bitterballen", "ut_bosanski_lonac", "ut_butter_tarts", "ut_byrek_me_spinaq", "ut_cachapas", "ut_carbonade_flamande", "ut_cepelinai", "ut_chiles_en_nogada", "ut_clam_chowder", "ut_fabada_asturiana", "ut_farikal", "ut_fergese", "ut_flia", "ut_frango_piri_piri", "ut_fritule", "ut_indio_viejo", "ut_iskender_kebab", "ut_jota", "ut_judd_mat_gaardebounen", "ut_kaesespaetzle", "ut_kama", "ut_kanelbullar", "ut_kapustnica", "ut_key_lime_pie", "ut_kjotsupa", "ut_kohuke", "ut_kranjska_klobasa", "ut_kugelis", "ut_kulajda", "ut_lamingtons", "ut_leche_flan", "ut_lohikeitto", "ut_mangu", "ut_mercimek_corbasi", "ut_mole_poblano", "ut_moules_marinieres", "ut_mulgipuder", "ut_pastel_de_nata", "ut_pastizzi", "ut_patatas_bravas", "ut_pierogi_ruskie", "ut_potica", "ut_risalamande", "ut_risotto_alla_milanese", "ut_roast_beef_yorkshire", "ut_rolex_uganda", "ut_sakotis", "ut_saltibarsciai", "ut_sauerbraten", "ut_sernik", "ut_shepherds_pie", "ut_silpancho", "ut_sklandrausis", "ut_skolebrod", "ut_sladke_buchty", "ut_sticky_toffee_pudding", "ut_svickova", "ut_tave_elbasani", "ut_tave_kosi", "ut_tourtiere", "ut_trdelnik", "ut_vepro_knedlo_zelo", "ut_vigoron", "ut_zagorski_strukli", "vinete_linte_tahini", "vinete_naut_nuci"]);

/** nume pe înțelesul tuturor (fără cuvinte străine pe care nu le știe nimeni) */
export const PLAIN_NAME: Record<string, string> = {
 "baba_ganoush": "Salată de vinete cu tahini și lipie",
 "mdb_52929": "Gogoșele mici",
 "ll_liptauer_pasta_aperitiv_din_branza_condi": "Pastă de brânză cu boia și ceapă",
 "ll_spatzle_sau_noknedli_galuscute_servite_c": "Gălușcuțe de casă",
 "ll_povitica_cozonac_cu_foarte_multa_nuca_re": "Cozonac cu multă nucă",
 "mdb_53100": "Prăjiturele cu afine și lămâie",
 "mdb_52901": "Prăjiturele cu stafide",
 "mdb_52902": "Prăjitură cu ovăz și ghimbir",
 "mdb_52932": "Prăjitură cu sirop la cuptor",
 "er_rosti": "Turtă de cartofi rași",
 "mdb_52931": "Tartă cu zahăr",
 "ut_menemen": "Ouă cu roșii și ardei la tigaie",
 "er_shakshouka_cu_carne_de_miel": "Ouă în sos de roșii cu carne tocată",
 "ll_bab_gulyas": "Gulaș cu fasole",
 "ll_bogracs_gulyas": "Gulaș la ceaun",
 "ll_fasole_scazuta_de_post_la_cuptor_reteta": "Fasole albă scăzută la cuptor",
 "ll_mancare_de_vara_cu_ardei_peperonata": "Mâncare de ardei cu roșii",
 "ll_kleftiko_de_miel_reteta_greceasca_a_cele": "Miel la cuptor în hârtie, cu cartofi",
 "ut_koettbullar": "Chiftele suedeze cu sos cremos",
 "er_pelmeni": "Colțunași cu carne (pelmeni)",
 "er_tocanita_ungureasca_porkolt": "Tocăniță ungurească de porc",
 "ll_supa_de_rosii_cu_paste_de_casa_tarhana": "Supă de roșii cu paste de casă",
 "ll_tarator_supa_rece_cu_castraveti_si_ustur": "Supă rece de castraveți cu iaurt",
 "ll_lucskos_reteta_ungureasca_de_zama_de_var": "Zamă de varză murată cu afumătură",
 "ll_taitei_cu_cartofi_grenadiermarsch_reteta": "Tăiței cu cartofi și cârnați",
 "ut_schweinshaxe": "Ciolan de porc la cuptor",
 "ll_smora_coapta_sau_kaiserschmarrn_reteta_d": "Șmoră (clătită ruptă, din Banat)",
 "bigos": "Varză murată cu carne și cârnați",
 "er_sarmale_sparte": "Sarmale sparte",
 "gazpacho": "Supă rece de roșii (gazpacho)",
 "ll_gazpacho_reteta_de_supa_rece_ideala_in_v": "Supă rece de roșii cu legume",
 "pui_ardei_rosii": "Pui cu ardei și roșii"
};

/** linte, năut, bulgur, quinoa, tahini, cușcuș: bune, dar nu de bază în bucătăria de acasă; apar mai rar */
export const LESS_COMMON_INGREDIENTS = new Set(['linte', 'linte_verde', 'naut', 'bulgur', 'quinoa', 'tahini', 'cuscus', 'lapte_cocos', 'tofu']);

/** aceleași valori ca în planner (CUISINE_FAM), pentru rețetele fără `familiar` */
export const CUISINE_DEFAULT: Record<string, number> = { ro: 1, it: 0.9, eu: 0.85, med: 0.8, fr: 0.6, es: 0.6, gr: 0.6, hu: 0.65, de: 0.65, us: 0.65, tr: 0.55, mx: 0.5, or: 0.55, ru: 0.55, as: 0.45, in: 0.45 };

/*
 * Bucătării puse greșit: site-urile românești de rețete au și mâncăruri străine
 * (ouă scoțiene scrise „chiftele umplute cu ou”, ratatouille, quiche, pide…). Le pun la locul lor,
 * ca în „Ca acasă” să nu apară ca mâncare românească de zi cu zi. Cele naturalizate (gulaș, musaca,
 * șnițel, papricaș, papanași, clătite, gomboți) rămân românești, că toată lumea le știe.
 */
import type { Cuisine } from '../logic/types';
export const CUISINE_FIX: Record<string, Cuisine> = {
  ll_chiftele_umplute_cu_oua_scotch_eggs: 'uk',
  ll_tortilla_de_cartofi_reteta_ieftina_si_sa: 'es',
  ll_pide_turcesti_cu_vita_si_legume_pizza_tu: 'tr',
  er_supa_de_ceapa: 'fr',
  ll_ratatouille: 'fr',
  ll_quiche_cu_gorgonzola_si_sunca: 'fr',
  er_quiche_cu_rosii_si_branza_de_capra: 'fr',
  ll_supa_minestrone_reteta_italiana_de_supa: 'it',
  ll_boeuf_stroganoff: 'ru',
  ll_fasole_scazuta_de_post_la_cuptor_reteta: 'gr',
  ll_salata_panzanella_salata_italiana_de_ros: 'it',
};

/** feluri care se mănâncă lângă altceva, nu ca gustare: rămân la Rețete, dar planul nu le pune la gustare */
export const SIDE_DISH = /^(Piure|Cartofi |Gălușcuțe|Legume rădăcinoase|Conopidă la cuptor|Felii de conopidă|Dovlecei pane|Spanac|Crochete de cartofi|Turtă de cartofi|Roșii provensale|Porumb cu|Bastonașe de dovlecei|Ciuperci gratinate|Ciuperci cu brânză|Broccoli cu iaurt|Tocinei|Nokedli|Lipii cu ceapă|Plăcinte pe lespede|Vinete coapte|Iaurt cu spanac)/;

/** mic dejunuri pe care le aștepți cu drag (planul le preferă dimineața) */
export const BREAKFAST_FAVORITES = new Set<string>([
  'st_omleta_cascaval', 'st_toast_sunca_cascaval', 'toast_avocado_ou', 'ou_fiert_avocado', 'tartine_avocado_post', 'll_oua_coapte_in_avocado', 'oua_posate_somon', 'paine_prajita_ou',
  'omleta_legume', 'omleta_ciuperci', 'omleta_frantuzeasca', 'omleta_cuptor_legume', 'omleta_cartofi_carnati', 'll_omleta_cu_sunca', 'll_omleta_cu_legume',
  'ochiuri_rosii', 'jumari_ceapa_verde', 'shakshuka_feta', 'clatite_americane', 'pancakes_banana', 'mini_clatite_pufoase',
  'clatite_branza', 'clatite_gem', 'll_clatite_simple_reteta_video_pas_cu_pas', 'sandvis_cald_sunca', 'mamaliga_branza', 'tortilla_spaniola', 'll_placinte_la_tigaie_cu_branza_si_verdetur',
  'iaurt_banana_arahide', 'overnight_oats', 'bruschete_rosii', 'er_toast_cu_ricotta_si_lamaie', 'tartine_ricotta_pere',
]);

/** doar primăvara (urzici, lobodă, leurdă, ștevie) */
export const SPRING_ONLY = /urzic|lobod|leurd|ștevie|stevie/i;

/*
 * Video-uri verificate cu ochiul. Unele nu erau ale rețetei (borcane cu carne crudă la „carne de porc în suc
 * propriu”, un desen animat la spaghete, sală de sport la batoane) sau nu mai există: le scot de tot.
 * Altele sunt bune, dar imaginea lor arată un om în bucătărie sau carne crudă, nu mâncarea: rămâne
 * video-ul la rețetă, dar nu folosesc imaginea lui ca poză a felului.
 */
export const BAD_VIDEO = new Set<string>(['er_carne_de_porc_in_suc_propriu', 'll_lucskos_reteta_ungureasca_de_zama_de_var', 'll_supa_crema_de_ciuperci',
  'er_batoane_de_ciocolata_si_unt_de_arahide', 'll_placinta_simpla_cu_mere', 'll_spaghete_cu_chiftelute_reteta_de_spaghet', 'er_friptura_de_miel_in_pergament_cu_legume',
  'll_supa_de_rosii', 'll_supa_de_mazare_cu_galuste', 'll_rulada_de_pui_dezosat']);
export const NO_THUMB = new Set<string>(['ll_racitura_de_pui', 'll_povitica_cozonac_cu_foarte_multa_nuca_re', 'er_lahmacun', 'll_carnaciori_din_carne_de_pui',
  'll_cotlet_de_porc_afumat_la_gratar', 'll_varza_a_la_cluj', 'll_placinta_cu_carne_de_pui', 'll_pastrav_afumat_la_gratar', 'll_spaghetti_alla_matriciana']);

/*
 * Felurile principale „de acasă”: ce gătește de obicei o familie din România (ciorbe, tocănițe, friptură
 * cu garnitură, sarmale, paste, pizza, șnițel…), alese de mână din cele peste o mie. Cu stilul „Ca acasă”
 * planul pune doar felurile de aici, plus ce alegi tu (bucătăriile bifate, ce ți-a plăcut, ce ai cerut).
 * Restul (supă de mere săsească, rață cu portocale, bucătării din toată lumea) rămân la Rețete.
 */
export const HOME_CORE = new Set<string>(["musaca_cartofi", "sarmale_vita_cuptor", "varza_carne_tocata", "gulas_vita", "fasole_carnati", "mici", "chiftele_marinate", "fasole_verde_carne", "rasol_vita", "varza_calita_porc", "bigos", "tocana_porc_varza_murata", "varza_murata_carnati", "chiftelute_cuptor_salata", "parjoale_piure", "snitel_porc", "ceafa_gratar_cartofi", "bors_coaste", "carnati_varza", "tocana_porc_cartofi", "cotlete_sos_rosii", "rosii_umplute", "sarmale", "sarmale_vita_carne", "chiftele_pui_marar", "burek_carne", "pui_intreg_cuptor", "supa_pui_taitei", "supa_galuste", "ciorba_peste", "iahnie_fasole", "ardei_umpluti_branza", "coltunasi_varza", "tocinei", "coltunasi_cartofi", "sarmale_post_vita", "ciorba_fasole_alba", "bors_sfecla_post", "ciorba_varza", "salata_boeuf", "salata_bulgareasca", "ut_ciorba_de_burta", "ll_supa_crema_de_cartofi_cu_praz_supa_vichy", "ll_supa_crema_de_dovleac", "er_ciorba_taraneasca_de_pui", "ll_sarmalute_de_gasca_in_foi_de_varza_rosie", "er_berbecut_cu_legume_la_tava", "er_carne_de_vita_cu_cartofi_la_tava", "ll_musaca_cu_carne_vinete_si_cartofi", "ll_pulpe_de_pui_la_cuptor_cu_vin_si_usturoi", "ll_gulas_din_carne_tocata_de_porc_reteta_si", "ll_gratin_de_broccoli_si_morcovi_cu_multa_b", "ll_pernute_din_piept_de_pui_chicken_nuggets", "ll_cascaval_pane_reteta_video", "ll_mancare_de_dovlecei_tuspais_ciuspais_cu", "ll_mancare_de_dovlecei_cu_rosii_si_ardei_re", "er_carne_de_porc_in_suc_propriu", "ll_ceafa_de_porc_marinata_la_gratar_reteta", "ll_escalop_de_pui_cu_ciuperci_cu_grasimi_si", "ll_macaroane_cu_branza_si_broccoli", "ll_pui_picant_cu_orez", "er_ardei_umpluti", "er_burek_de_cartofi_si_dovlecei_cu_branza", "er_carne_de_porc_cu_usturoi_si_rosii", "er_cartofi_cu_ceapa_si_bacon", "er_chiftele_cu_cartofi_noi_si_ardei_la_cupt", "er_chiftelute_lenese_cu_cartofi_copti", "er_coltunasi_de_post", "er_cotlete_de_porc_la_tava", "er_fasole_verde_cu_muschiulet_de_porc_la_cu", "er_friptura_de_vita_in_vin_rosu", "er_gulas_de_porc_cu_varza", "er_jumatati_de_pui_la_cuptor", "er_lecso_cu_cartofi", "er_mamaliguta_cu_branza", "er_mancarica_de_mazare_cu_carne_de_pui", "er_mazare_cu_carne_de_porc", "er_mazare_cu_cartofi_si_morcovi_noi", "er_muschiulet_de_porc_la_gratar_cu_cartofi", "er_muschiulet_de_porc_la_tigaie_cu_mazare", "er_ghiveci_de_legume_cu_branza", "er_papricas_de_ciuperci", "er_papricas_de_pui_cu_galuscute_de_faina", "er_pastrav_la_tigaie", "er_peste_cu_legume_la_cuptor", "er_plachie_de_peste", "er_piept_de_pui_cu_salsa_de_rosii_cherry_co", "er_pilaf_cu_carne_de_porc", "er_pui_cu_ardei", "er_pui_cu_dovlecei", "er_pui_cu_rosii_si_vinete", "er_pui_cu_tarhon", "er_pui_la_gratar", "er_pui_manastiresc", "er_pui_cajun_la_cuptor", "er_pulpe_de_pui_la_cuptor_fragede_si_aromat", "er_rulouri_de_carne_mozaic", "er_saramura_de_pui", "er_sarmale_sparte", "er_snitele_de_porc", "er_somon_cu_broccoli_la_cuptor", "er_spanac_si_cartofi_sote", "er_tocanita_de_cartofi_cu_carne_de_porc", "er_tocanita_de_peste_cu_legume", "er_tocanita_de_vita_si_vinete", "er_tocanita_din_carne_de_porc", "er_tocanita_ungureasca_porkolt", "er_supa_de_conopida", "er_supa_de_mazare", "er_supa_de_varza", "ll_ciorba_de_cartofi_cu_oua_intregi_si_carn", "ll_supa_de_rosii", "ll_supa_de_rosii_cu_paste_de_casa_tarhana", "er_supa_crema_de_morcovi_cu_ricotta", "ll_friptura_de_vita_marinata", "er_chiftele_de_pui_in_air_fryer", "er_degetele_de_pui_crocante_in_air_fryer", "er_dovlecei_la_cuptor_cu_rosii_si_parmezan", "ll_papricas_de_pui_cu_smantana", "ll_taitei_cu_cartofi_grenadiermarsch_reteta", "ll_bab_gulyas", "ll_ciorba_ardeleneasca_de_fasole_verde", "ll_ciorba_ardeleneasca_de_urzici_reteta_vid", "ll_ciorba_ardeleneasca_de_varza", "ll_ciorba_de_afumatura_ca_in_ardeal_cu_tarh", "ll_ciorba_de_cartofi_cu_afumatura_si_tarhon", "ll_ciorba_de_cartofi_cu_tarhon_reteta_de_po", "ll_ciorba_de_conopida_reteta_fara_carne", "ll_ciorba_de_dovlecei_cu_cartofi_reteta_sim", "ll_ciorba_de_fasole_boabe_de_post", "ll_ciorba_de_fasole_cu_tarhon_si_afumatura", "ll_ciorba_de_fasole_verde_fara_carne", "ll_ciorba_de_legume_reteta_de_post_simpla", "ll_ciorba_de_miel_cu_bors_si_leustean", "ll_ciorba_de_miel_turceasca", "ll_ciorba_de_perisoare_de_pui_si_dovlecei", "ll_ciorba_de_salata_cu_afumatura_reteta_ard", "ll_ciorba_radauteana", "ll_ciorba_taraneasca_de_vacuta_reteta_pas_c", "ll_supa_crema_de_ardei_copti", "ll_supa_crema_de_ciuperci", "ll_supa_crema_de_conopida", "ll_supa_crema_de_dovlecei", "ll_supa_de_linte_rosie", "ll_supa_de_mazare_cu_galuste", "ll_supa_deasa_de_varza_reteta_saseasca_gust", "ll_supa_reginei_koniginsuppe_reteta_saseasc", "ll_supa_ungureasca_de_oua_tojasleves_reteta", "ll_tarator_supa_rece_cu_castraveti_si_ustur", "er_ciorba_de_conopida", "er_ciorba_de_miel_cu_leustean", "er_supa_de_mazare_cu_galuste", "er_supa_de_pui_cu_mazare_si_galuscute", "er_supa_de_varza_cu_carne_tocata", "ll_antricot_de_vita_la_gratar", "ll_ardei_umpluti", "ll_ardei_umpluti_cu_carne_de_pui_in_sos_de", "ll_ardei_umpluti_de_post", "ll_aripi_de_curcan_la_cuptor_marinate_retet", "ll_aripioare_de_pui_la_cuptor_crocante_si_p", "ll_aripioare_de_pui_la_gratar", "ll_aripioare_la_friteuza_cu_aer_cald_gustoa", "ll_bogracs_gulyas", "ll_broccoli_cu_cartofi_la_cuptor_gratinati", "ll_budinca_de_cartofi_si_dovlecei_rasi_la_c", "ll_budinca_de_dovlecei", "ll_carnaciori_din_carne_de_pui", "ll_cartofi_copti_umpluti_cu_branza_si_bacon", "ll_cartofi_copti_zdrobiti_cu_branza_si_baco", "ll_cartofi_cu_bacon_si_smantana_la_cuptor_r", "ll_cartofi_frantuzesti_la_cuptor_reteta_sim", "ll_cartofi_gratinati_cu_afumatura_si_ceapa", "ll_cartofi_la_cuptor_cu_bacon_si_ceapa_rete", "ll_ceafa_de_porc_cu_moare_de_varza_gatita_l", "ll_chiftele_gratinate_cu_cartofi_si_sos_de", "ll_chiftelute_de_pui_cu_dovlecei", "ll_chiftelute_nemtesti_in_sos_de_mustar_si", "ll_ciulama_de_pui_cu_ciuperci_si_smantana", "ll_coaste_de_porc_la_gratar_cu_marinada_pic", "ll_conopida_gratinata_budinca_de_conopida_f", "ll_cotlet_de_porc_afumat_la_gratar", "ll_cotlet_de_porc_cu_sos_de_rosii_reteta_ra", "ll_cotlet_de_porc_dezosat_la_cuptor_reteta", "ll_cotlet_de_porc_la_tigaie_secretele_unei", "ll_cotlet_de_porc_rumen_cartofi_aurii_si_sa", "ll_crispy_de_pui_la_air_fryer_reteta_video", "ll_dovlecei_cu_branza_si_rosii_la_cuptor", "ll_dovlecei_gratinati_fara_carne_la_cuptor", "ll_dovlecei_umpluti_cu_carne", "ll_dovlecei_umpluti_cu_carne_de_pui_in_sos", "ll_escalop_de_porc_cu_ciuperci", "ll_fasole_batuta_cu_ceapa_calita_reteta_ca", "ll_fasole_boabe_cu_ciolan_afumat", "ll_fasole_cu_afumatura", "ll_fasole_cu_carnati", "ll_fasole_pastai_cu_usturoi_si_rosii_pastai", "ll_ficatei_de_pui_cu_ceapa_caramelizata_si", "ll_ficatei_de_pui_cu_ceapa_la_tigaie", "ll_frigarui_din_carnati_cu_ciuperci_si_legu", "ll_friptura_de_miel_cu_usturoi_si_rozmarin", "ll_friptura_de_miel_la_cuptor", "ll_friptura_de_porc_cu_bere", "ll_friptura_de_porc_cu_glazura_aromata", "ll_friptura_de_turda_reteta_de_friptura_de", "ll_friptura_de_vita_la_foc_mic_cu_doua_felu", "ll_friptura_de_vitel_la_cuptor_spata_de_vit", "ll_friptura_de_zalau_reteta", "ll_friptura_inabusita_de_porc_cu_ceapa_si_m", "ll_galuste_pe_varza_kraut_und_knedl", "ll_ghiveci_calugaresc_reteta_de_post_sanato", "ll_ghiveci_de_legume_cu_orez_reteta_simpla", "ll_ghiveci_de_legume_de_iarna_de_post", "ll_gratin_de_dovlecei", "ll_gulas_de_vitel_cu_galuste_si_cartofi_ret", "ll_gulas_secuiesc_cu_carne_de_porc_reteta_s", "ll_iahnie_de_fasole_boabe_reteta_de_post", "ll_mancare_de_ardei_copti_de_post", "ll_mancare_de_cartofi_cu_carne_tocata_la_cu", "ll_mancare_de_cartofi_tocanita_simpla_de_po", "ll_mancare_de_fasole", "ll_mancare_de_fasole_verde_cu_pui", "ll_mancare_de_fasole_verde_pastai_cu_carne", "ll_mancare_de_linte_de_post_cu_rosii_si_leg", "ll_mancare_de_mazare_cu_morcovi", "ll_mancare_de_mazare_cu_pui_si_galuste", "ll_mancare_de_praz_cu_carne", "ll_mancare_de_rosii_tocanita_de_rosii_olten", "ll_mancare_de_vara_cu_ardei_peperonata", "ll_mancare_de_vinete_reteta_turceasca_soslu", "ll_mititei_reteta_de_pasta_de_mici_facuta_a", "ll_musaca_de_cartofi_cu_carne_tocata", "ll_musaca_de_cartofi_de_post", "ll_musaca_de_varza_cu_carne_tocata_reteta_d", "er_ciorba_de_cartofi_cu_zeama_de_varza", "er_ciorba_de_fasole_cu_tarhon", "er_ciorba_de_legume", "er_ciorba_de_loboda", "er_ciorba_de_peste", "er_ciorba_de_vacuta", "er_supa_de_cartofi_si_broccoli_cu_carnati", "er_supa_de_pui_cu_legume_si_orez", "ll_muschiulet_de_porc_la_cuptor_reteta_cu_t", "ll_muschiulet_de_porc_umplut_cu_ciuperci_ru", "ll_muschiulet_impletit_cu_bacon_la_cuptor_c", "ll_orez_prajit_cu_legume_si_ou_reteta_detal", "ll_ostropel_de_pui", "ll_papricas_de_pui_cu_cartofi_reteta_simpla", "ll_parjoale_moldovenesti_reteta_simpla_de_p", "ll_piept_de_curcan_cu_sos_de_piper_rosu_o_r", "ll_piept_de_porc_la_gratar_marinat_in_bere", "ll_piept_de_porc_la_tigaie_cu_cimbru_si_ust", "ll_piept_de_pui_cordon_bleu", "ll_piept_de_pui_cu_ciuperci_si_smantana_ret", "ll_piept_de_pui_cu_legume", "ll_piept_de_pui_in_sos_de_rosii_cu_usturoi", "ll_piept_de_pui_in_sos_de_smantana_si_musta", "ll_piept_de_pui_kiev", "ll_piept_de_pui_la_gratar", "ll_pilaf_de_orez_cu_ciuperci_reteta_de_post", "ll_pilaf_de_orez_cu_pui", "ll_pilaf_de_orez_cu_pui_si_mazare_reteta_si", "ll_pui_cu_sos_de_ardei_copti_reteta_video_s", "ll_pui_fript_ca_la_rotiserie_la_friteuza_cu", "ll_pui_fript_la_perfectie_metoda_cuptorului", "ll_pui_la_capac_reteta_din_vremuri_mai_bune", "ll_pui_la_cuptor_in_punga_de_hartie_reteta", "ll_pui_pe_sticla_la_cuptor_reteta_simpla_ex", "ll_pulpa_de_porc_la_cuptor_cu_sorici_crocan", "ll_pulpe_de_curcan_la_cuptor_marinate_cu_us", "ll_pulpe_de_pui_cu_cartofi_la_cuptor", "ll_pulpe_de_pui_la_cuptor", "ll_pulpe_de_pui_la_cuptor_cu_rosii_si_carto", "ll_pulpe_de_pui_marinate_in_iaurt_la_cuptor", "ll_pulpe_si_aripioare_de_pui_in_crusta_croc", "ll_rata_pe_varza_calita_dulce_sau_acra_la_c", "er_ciorba_de_potroace", "er_ciorba_de_pui", "er_supa_crema_de_broccoli", "er_supa_crema_de_cartofi", "er_supa_crema_de_legume", "er_supa_de_vita_cu_fidea", "ll_rulouri_de_vinete_cu_carne_si_sos_de_ros", "ll_sarmale_cu_varza_dulce", "ll_sarmale_in_foi_de_varza_murata", "ll_sarmale_in_foi_de_vita_cu_sos_de_marar_r", "ll_sarmale_traditionale_in_foi_de_varza_mur", "ll_snitel_de_porc", "ll_snitel_din_piept_de_pui_in_pesmet_reteta", "ll_spanac_cu_usturoi_si_lapte_reteta_video", "ll_stufat_de_miel_reteta_pas_cu_pas", "ll_tocanita_de_porc_reteta_traditionala", "ll_tocanita_de_pui_cu_ceapa_reteta_simpla_t", "ll_tocanita_de_vita_cu_ciuperci", "ll_varza_a_la_cluj", "ll_varza_calita_cu_carnati_de_casa", "ll_varza_calita_cu_coaste_de_porc_la_cuptor", "ll_varza_murata_cu_carne_de_porc_reteta_sim", "er_ardei_umpluti_cu_carne_si_bulgur", "er_aripioare_in_stil_spaniol_cu_cartofi_la", "ll_clatite_cu_spanac_si_ricotta_la_cuptor", "ll_placinta_cu_carne_de_pui", "er_fasole_verde_cu_jumari_de_oua", "er_placinta_cu_carne", "ll_peste_la_cuptor_cu_rosii_si_usturoi_rete", "ll_peste_in_crusta_aromata_la_tigaia_dry_co", "ll_pastrav_afumat_la_gratar", "ll_somon_in_crusta_aromata_la_cuptor", "ll_pastrav_la_cuptor_reteta_pas_cu_pas", "ll_peste_prajit_in_crusta_crocanta_cu_bere", "ll_pastrav_prajit_in_crusta_de_malai_reteta", "ll_pastrav_la_cuptor_cu_legume_reteta_expli", "ll_pastrav_la_gratar_reteta_simpla", "ll_somon_la_tigaie_cu_orez_brun_si_legume_r", "ll_peste_prajit_in_crusta_de_malai_cu_mujde", "ll_macaroane_cu_varza_la_cuptor_cu_pesmet", "ll_macaroane_cu_branza_la_cuptor_sarate", "ll_turos_csusza_taitei_cu_branza_de_vaci_si", "ll_salata_de_pui_cu_telina_si_mar_reteta_vi", "ll_salata_orientala_reteta_simpla_de_post", "ll_salata_cu_piept_de_pui", "ll_salata_de_pui_cu_portocale_si_sfecla_ros", "ll_salata_de_ton_cu_porumb_si_legume_reteta", "er_salata_de_morcovi_cu_piept_de_pui_in_air", "stroganoff_vita", "spaghete_bolognese", "musaca_vinete", "burger_vita_ou", "friptura_vita_legume", "snitel_vita", "chiftele_vita_ceapa", "friptura_vita_ciuperci", "vita_inabusita_morcovi", "omleta_cartofi_carnati", "cotlete_mere", "varza_rosie_carnati", "orez_prajit_pui", "paste_pui_smantana", "pui_ardei_rosii", "gratin_pui_piure", "shaorma_pui", "pui_vin_rosu", "pui_mustar_smantana", "pui_ceapa_piure", "pui_crocant_kfc", "pui_cartofi_gratinati", "pulpe_pui_boia_afumata", "pizza_margherita", "fettuccine_alfredo", "lasagna_carne", "carbonara", "penne_arrabbiata", "cannelloni_spanac", "somon_rosii_lamaie", "macrou_gratar", "shakshuka_feta", "tortilla_spaniola", "omleta_cuptor_legume", "supa_crema_rosii", "supa_crema_broccoli", "mdb_52783", "ut_schweinshaxe", "ut_wiener_schnitzel", "ll_ciorba_de_miel_a_la_grec_reteta_greceasc", "ll_risotto_cu_ciuperci_reteta_video", "ll_pui_cu_parmezan_reteta_de_pollo_alla_par", "er_aripioare_picante_kfc", "er_bulz", "er_escalop_zingara", "er_gulas_austriac", "er_legume_umplute_cu_carne_si_orez", "er_macaroane_cu_carne_de_vitel", "er_muschiulet_marinat_la_gratar_cu_spanac", "er_pelmeni", "er_pizza", "er_rosii_umplute_cu_orez", "ll_souvlaki_de_pui_cu_legume", "ll_ciorba_de_legume_a_la_grec_reteta_simpla", "ll_ciorba_de_pui_a_la_grec", "er_ciorba_de_perisoare_a_la_grec", "ll_boeuf_stroganoff", "ll_piept_de_pui_umplut_cu_feta_si_spanac_re", "er_ciorba_de_peste_a_la_grec", "ll_paste_la_cuptor_cu_ragu_de_carne_si_mozz", "ll_spaghete_cu_chiftelute_reteta_de_spaghet", "er_paste_cu_ton_si_rosii_cherry", "er_paste_cu_carne_si_spanac", "er_spaghete_cu_rosii_cherry", "er_paste_cu_mazare_si_costita", "ll_salata_mediteraneana_cu_pui_la_grill_ret"]);

/*
 * Felurile pe care le gătește toată lumea azi, nu doar cele „ca la bunica”: paste, wrap-uri, chili, curry de pui,
 * tăiței la tigaie, quesadilla. Intră în „Ca acasă” alături de HOME_CORE, ca planul să fie variat și la buget mic
 * (multe dintre ele sunt printre cele mai ieftine feluri). Lista e aleasă după ce gătesc studenții și cei cu buget mic.
 */
export const POPULAR = new Set<string>([
  // paste
  'er_pasta_aglio_olio_e_peperoncino', 'er_paste_cu_lamaie', 'er_paste_cu_crema_de_dovlecei', 'er_paste_cu_ton_si_salsa_verde',
  'll_spaghetti_alla_puttanesca', 'er_paste_caprese', 'll_spaghetti_alla_matriciana', 'er_paste_cu_ricotta_usturoi_si_verdeturi',
  'll_paste_cu_sos_de_ardei_copti', 'salata_paste_mozzarella', 'er_pui_cu_paste_orzo', 'paste_pui_fajita', 'er_risotto_cu_rosii',
  'll_supa_minestrone_reteta_italiana_de_supa',
  // lipii, burgeri, pizza
  'er_pizza_turceasca', 'sandvis_pui_pane', 'mdb_53013', 'er_hamburger_sarbesc', 'wrap_vita', 'tacos_pui_cuptor', 'fajitas_naut',
  'enchiladas_pui', 'er_kebab_de_pui_la_farfurie_reteta_in_air_f', 'ut_quiche_lorraine',
  // chili, curry, tigaie
  'chili_con_carne', 'll_chili_fara_carne_reteta_vegana_cu_arome', 'chili_vegetarian', 'curry_pui_cartofi', 'er_curry_de_pui_cu_unt',
  'pui_teriyaki_orez', 'pui_dulce_acrisor', 'er_pui_chinezesc_cu_ardei_si_ciuperci', 'er_orez_cu_legume_la_wok', 'ramen_ou',
  'oua_rosii_wok', 'shakshuka', 'dal_linte', 'pui_katsu_curry', 'katsudon', 'er_bol_de_orez_cu_cocos_pui_dulce_picant_si',
  // tigaie și cuptor, ieftine
  'ratatouille', 'pisto_oua', 'er_tocanita_irlandeza', 'orez_pui_carnati', 'naut_carnati_spanac', 'aripioare_lamaie_usturoi',
  'pui_rosii_masline', 'pui_marengo', 'pui_miere_balsamic', 'galuste_branza_bacon', 'piure_spanac_carnati', 'salata_cartofi_oua',
  'er_ghiveci_de_legume_cu_linte_si_oua_ochiur', 'er_bulgur_cu_naut',
]);

/** timpul real, când sursa dă doar timpul de pregătire (carnea în suc propriu stă 2 ore la cuptor) */
export const PREP_FIX: Record<string, number> = { er_carne_de_porc_in_suc_propriu: 135 };
