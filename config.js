// =====================================================================
//  Elim's · Configuración de la app
//  Este es el ÚNICO archivo que necesitas editar.
// =====================================================================
window.ELIMS_CONFIG = {
  negocio: "Elim's",

  // Sucursales. Si abres una nueva, agrégala aquí (respeta las comillas y comas).
  sucursales: ["Desamparados", "León XIII", "San Rafael de Alajuela"],

  // ---------------------------------------------------------------
  //  BASE DE DATOS COMPARTIDA (Supabase)
  //  Mientras estos dos valores estén vacíos, la app funciona en
  //  MODO LOCAL: los datos se guardan solo en el navegador del
  //  dispositivo donde se usa (sirve para probar, NO para operar
  //  las 3 sucursales a la vez).
  //
  //  Para operar en serio, sigue el Paso 4 del README y pega aquí:
  //   - supabaseUrl: la "Project URL" (https://xxxx.supabase.co)
  //   - supabaseKey: la "Publishable key" (empieza con sb_publishable_)
  //     En proyectos viejos se llama "anon key"; también sirve.
  //  NUNCA pegues aquí la "Secret key" ni la "service_role".
  // ---------------------------------------------------------------
  supabaseUrl: "https://xkfiovdngntaukldzvmy.supabase.co",
  supabaseKey: "sb_publishable_OiAUvYfoMryCIL8Obj8a3w_haH--7fW",
};
