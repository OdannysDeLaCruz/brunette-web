
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "banners": {
                  Row: {
                    "activo": boolean,"desde": string | null,"enlace": string | null,"hasta": string | null,"id": string,"imagen_url": string | null,"orden": number,"sticker": string | null,"subtitulo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"desde"?: string | null,"enlace"?: string | null,"hasta"?: string | null,"id"?: string,"imagen_url"?: string | null,"orden"?: number,"sticker"?: string | null,"subtitulo"?: string,"titulo"?: string
                  }
                  Update: {
                    "activo"?: boolean,"desde"?: string | null,"enlace"?: string | null,"hasta"?: string | null,"id"?: string,"imagen_url"?: string | null,"orden"?: number,"sticker"?: string | null,"subtitulo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    
                  ]
                },"cash_movements": {
                  Row: {
                    "cash_session_id": string,"created_at": string,"id": string,"monto": number,"motivo": string,"tipo": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cash_session_id": string,"created_at"?: string,"id"?: string,"monto": number,"motivo": string,"tipo": string,"user_id"?: string | null
                  }
                  Update: {
                    "cash_session_id"?: string,"created_at"?: string,"id"?: string,"monto"?: number,"motivo"?: string,"tipo"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_movements_cash_session_id_fkey"
      columns: ["cash_session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_sessions": {
                  Row: {
                    "abierta_at": string,"abierta_por": string,"base_inicial": number,"cerrada_at": string | null,"cerrada_por": string | null,"corregida_at": string | null,"corregida_por": string | null,"daviplata_contado": number | null,"daviplata_esperado": number | null,"diferencia": number | null,"efectivo_contado": number | null,"efectivo_esperado": number | null,"id": string,"nequi_contado": number | null,"nequi_esperado": number | null,"nota": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "abierta_at"?: string,"abierta_por": string,"base_inicial": number,"cerrada_at"?: string | null,"cerrada_por"?: string | null,"corregida_at"?: string | null,"corregida_por"?: string | null,"daviplata_contado"?: number | null,"daviplata_esperado"?: number | null,"diferencia"?: number | null,"efectivo_contado"?: number | null,"efectivo_esperado"?: number | null,"id"?: string,"nequi_contado"?: number | null,"nequi_esperado"?: number | null,"nota"?: string | null
                  }
                  Update: {
                    "abierta_at"?: string,"abierta_por"?: string,"base_inicial"?: number,"cerrada_at"?: string | null,"cerrada_por"?: string | null,"corregida_at"?: string | null,"corregida_por"?: string | null,"daviplata_contado"?: number | null,"daviplata_esperado"?: number | null,"diferencia"?: number | null,"efectivo_contado"?: number | null,"efectivo_esperado"?: number | null,"id"?: string,"nequi_contado"?: number | null,"nequi_esperado"?: number | null,"nota"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "activa": boolean,"created_at": string,"id": string,"imagen_url": string | null,"nombre": string,"orden": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"created_at"?: string,"id"?: string,"imagen_url"?: string | null,"nombre": string,"orden"?: number,"slug": string
                  }
                  Update: {
                    "activa"?: boolean,"created_at"?: string,"id"?: string,"imagen_url"?: string | null,"nombre"?: string,"orden"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"color_families": {
                  Row: {
                    "id": string,"nombre": string,"orden": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"nombre": string,"orden"?: number
                  }
                  Update: {
                    "id"?: string,"nombre"?: string,"orden"?: number
                  }
                  Relationships: [
                    
                  ]
                },"inventory_movements": {
                  Row: {
                    "cantidad": number,"costo_unitario": number | null,"created_at": string,"id": string,"motivo": string | null,"precio_unitario": number | null,"ref_id": string | null,"ref_tipo": string | null,"stock_resultante": number,"tipo": Database["public"]['Enums']["movement_type"],"user_id": string | null,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad": number,"costo_unitario"?: number | null,"created_at"?: string,"id"?: string,"motivo"?: string | null,"precio_unitario"?: number | null,"ref_id"?: string | null,"ref_tipo"?: string | null,"stock_resultante": number,"tipo": Database["public"]['Enums']["movement_type"],"user_id"?: string | null,"variant_id": string
                  }
                  Update: {
                    "cantidad"?: number,"costo_unitario"?: number | null,"created_at"?: string,"id"?: string,"motivo"?: string | null,"precio_unitario"?: number | null,"ref_id"?: string | null,"ref_tipo"?: string | null,"stock_resultante"?: number,"tipo"?: Database["public"]['Enums']["movement_type"],"user_id"?: string | null,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_movements_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "bajo_pedido": boolean,"cantidad": number,"cantidad_descontada": number,"color_snapshot": string | null,"costo_unitario": number | null,"dias_entrega": number | null,"id": string,"nombre_snapshot": string,"order_id": string,"precio_unitario": number,"product_id": string | null,"unidad": string,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bajo_pedido"?: boolean,"cantidad": number,"cantidad_descontada"?: number,"color_snapshot"?: string | null,"costo_unitario"?: number | null,"dias_entrega"?: number | null,"id"?: string,"nombre_snapshot": string,"order_id": string,"precio_unitario": number,"product_id"?: string | null,"unidad"?: string,"variant_id"?: string | null
                  }
                  Update: {
                    "bajo_pedido"?: boolean,"cantidad"?: number,"cantidad_descontada"?: number,"color_snapshot"?: string | null,"costo_unitario"?: number | null,"dias_entrega"?: number | null,"id"?: string,"nombre_snapshot"?: string,"order_id"?: string,"precio_unitario"?: number,"product_id"?: string | null,"unidad"?: string,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "acepto_datos_at": string,"barrio": string | null,"cash_session_id": string | null,"celular": string,"codigo": string,"created_at": string,"direccion": string | null,"entregado_at": string | null,"envio_gratis": boolean,"estado": Database["public"]['Enums']["order_status"],"id": string,"idempotency_key": string,"medio_pago": string | null,"municipio": string | null,"nombre": string,"nota_interna": string | null,"notas": string | null,"subtotal": number,"tipo_entrega": Database["public"]['Enums']["delivery_type"],"token": string,"updated_at": string,"valor_envio": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acepto_datos_at": string,"barrio"?: string | null,"cash_session_id"?: string | null,"celular": string,"codigo"?: string,"created_at"?: string,"direccion"?: string | null,"entregado_at"?: string | null,"envio_gratis"?: boolean,"estado"?: Database["public"]['Enums']["order_status"],"id"?: string,"idempotency_key": string,"medio_pago"?: string | null,"municipio"?: string | null,"nombre": string,"nota_interna"?: string | null,"notas"?: string | null,"subtotal": number,"tipo_entrega": Database["public"]['Enums']["delivery_type"],"token"?: string,"updated_at"?: string,"valor_envio"?: number | null
                  }
                  Update: {
                    "acepto_datos_at"?: string,"barrio"?: string | null,"cash_session_id"?: string | null,"celular"?: string,"codigo"?: string,"created_at"?: string,"direccion"?: string | null,"entregado_at"?: string | null,"envio_gratis"?: boolean,"estado"?: Database["public"]['Enums']["order_status"],"id"?: string,"idempotency_key"?: string,"medio_pago"?: string | null,"municipio"?: string | null,"nombre"?: string,"nota_interna"?: string | null,"notas"?: string | null,"subtotal"?: number,"tipo_entrega"?: Database["public"]['Enums']["delivery_type"],"token"?: string,"updated_at"?: string,"valor_envio"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_cash_session_id_fkey"
      columns: ["cash_session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "id": string,"orden": number,"product_id": string,"url": string,"variant_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"orden"?: number,"product_id": string,"url": string,"variant_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"orden"?: number,"product_id"?: string,"url"?: string,"variant_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_images_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"product_special_prices": {
                  Row: {
                    "precio_mayorista": number | null,"precio_peinadora": number | null,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "precio_mayorista"?: number | null,"precio_peinadora"?: number | null,"product_id": string
                  }
                  Update: {
                    "precio_mayorista"?: number | null,"precio_peinadora"?: number | null,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_special_prices_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_variants": {
                  Row: {
                    "activa": boolean,"codigo_color": string | null,"created_at": string,"dias_entrega": number | null,"familia_color": string | null,"id": string,"muestra_hex": string | null,"muestra_img": string | null,"nombre_color": string | null,"oculta": boolean,"orden": number,"precio": number | null,"product_id": string,"stock": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"codigo_color"?: string | null,"created_at"?: string,"dias_entrega"?: number | null,"familia_color"?: string | null,"id"?: string,"muestra_hex"?: string | null,"muestra_img"?: string | null,"nombre_color"?: string | null,"oculta"?: boolean,"orden"?: number,"precio"?: number | null,"product_id": string,"stock"?: number
                  }
                  Update: {
                    "activa"?: boolean,"codigo_color"?: string | null,"created_at"?: string,"dias_entrega"?: number | null,"familia_color"?: string | null,"id"?: string,"muestra_hex"?: string | null,"muestra_img"?: string | null,"nombre_color"?: string | null,"oculta"?: boolean,"orden"?: number,"precio"?: number | null,"product_id"?: string,"stock"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_variants_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "activo": boolean,"category_id": string | null,"created_at": string,"descripcion": string,"descuento_desde": string | null,"descuento_hasta": string | null,"descuento_pct": number | null,"destacado": boolean,"id": string,"minimo": number,"nombre": string,"nuevo": boolean,"peso_g": number | null,"precio": number,"salto": number,"slug": string,"unidad": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"category_id"?: string | null,"created_at"?: string,"descripcion"?: string,"descuento_desde"?: string | null,"descuento_hasta"?: string | null,"descuento_pct"?: number | null,"destacado"?: boolean,"id"?: string,"minimo"?: number,"nombre": string,"nuevo"?: boolean,"peso_g"?: number | null,"precio": number,"salto"?: number,"slug": string,"unidad"?: string,"updated_at"?: string
                  }
                  Update: {
                    "activo"?: boolean,"category_id"?: string | null,"created_at"?: string,"descripcion"?: string,"descuento_desde"?: string | null,"descuento_hasta"?: string | null,"descuento_pct"?: number | null,"destacado"?: boolean,"id"?: string,"minimo"?: number,"nombre"?: string,"nuevo"?: boolean,"peso_g"?: number | null,"precio"?: number,"salto"?: number,"slug"?: string,"unidad"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"purchase_items": {
                  Row: {
                    "cantidad": number,"costo_unitario": number,"id": string,"purchase_id": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad": number,"costo_unitario": number,"id"?: string,"purchase_id": string,"variant_id": string
                  }
                  Update: {
                    "cantidad"?: number,"costo_unitario"?: number,"id"?: string,"purchase_id"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_items_purchase_id_fkey"
      columns: ["purchase_id"]
isOneToOne: false
      referencedRelation: "purchases"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"purchases": {
                  Row: {
                    "created_at": string,"fecha": string,"id": string,"idempotency_key": string | null,"nota": string | null,"proveedor": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fecha"?: string,"id"?: string,"idempotency_key"?: string | null,"nota"?: string | null,"proveedor"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"fecha"?: string,"id"?: string,"idempotency_key"?: string | null,"nota"?: string | null,"proveedor"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"sale_items": {
                  Row: {
                    "cantidad": number,"color_snapshot": string | null,"costo_total": number | null,"costo_unitario": number | null,"id": string,"nombre_snapshot": string,"precio_lista": number,"precio_unitario": number,"product_id": string,"sale_id": string,"total": number,"unidad": string,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cantidad": number,"color_snapshot"?: string | null,"costo_total"?: number | null,"costo_unitario"?: number | null,"id"?: string,"nombre_snapshot": string,"precio_lista": number,"precio_unitario": number,"product_id": string,"sale_id": string,"total": number,"unidad": string,"variant_id": string
                  }
                  Update: {
                    "cantidad"?: number,"color_snapshot"?: string | null,"costo_total"?: number | null,"costo_unitario"?: number | null,"id"?: string,"nombre_snapshot"?: string,"precio_lista"?: number,"precio_unitario"?: number,"product_id"?: string,"sale_id"?: string,"total"?: number,"unidad"?: string,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "anulada": boolean,"anulada_at": string | null,"anulada_por": string | null,"cash_session_id": string,"costo_total": number | null,"created_at": string,"descuento_total": number,"id": string,"idempotency_key": string,"medio_pago": string,"motivo_anulacion": string | null,"numero": string,"tipo_cliente": string,"total": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anulada"?: boolean,"anulada_at"?: string | null,"anulada_por"?: string | null,"cash_session_id": string,"costo_total"?: number | null,"created_at"?: string,"descuento_total"?: number,"id"?: string,"idempotency_key": string,"medio_pago": string,"motivo_anulacion"?: string | null,"numero"?: string,"tipo_cliente": string,"total": number,"user_id": string
                  }
                  Update: {
                    "anulada"?: boolean,"anulada_at"?: string | null,"anulada_por"?: string | null,"cash_session_id"?: string,"costo_total"?: number | null,"created_at"?: string,"descuento_total"?: number,"id"?: string,"idempotency_key"?: string,"medio_pago"?: string,"motivo_anulacion"?: string | null,"numero"?: string,"tipo_cliente"?: string,"total"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_cash_session_id_fkey"
      columns: ["cash_session_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "activo": boolean,"created_at": string,"nombre": string,"rol": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"nombre": string,"rol": string,"user_id": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"nombre"?: string,"rol"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "direccion": string,"envio_gratis_desde": number | null,"envio_gratis_modo": Database["public"]['Enums']["free_delivery_mode"],"facebook": string,"horario": string,"id": number,"instagram": string,"maps_url": string,"msg_mayoristas": string,"nit": string,"nombre_tienda": string,"politica_datos": string,"razon_social": string,"tiktok": string,"tope_descuento_vendedor": number,"whatsapp": string
                  }
                  ComputedFields: never
                  Insert: {
                    "direccion"?: string,"envio_gratis_desde"?: number | null,"envio_gratis_modo"?: Database["public"]['Enums']["free_delivery_mode"],"facebook"?: string,"horario"?: string,"id"?: number,"instagram"?: string,"maps_url"?: string,"msg_mayoristas"?: string,"nit"?: string,"nombre_tienda"?: string,"politica_datos"?: string,"razon_social"?: string,"tiktok"?: string,"tope_descuento_vendedor"?: number,"whatsapp"?: string
                  }
                  Update: {
                    "direccion"?: string,"envio_gratis_desde"?: number | null,"envio_gratis_modo"?: Database["public"]['Enums']["free_delivery_mode"],"facebook"?: string,"horario"?: string,"id"?: number,"instagram"?: string,"maps_url"?: string,"msg_mayoristas"?: string,"nit"?: string,"nombre_tienda"?: string,"politica_datos"?: string,"razon_social"?: string,"tiktok"?: string,"tope_descuento_vendedor"?: number,"whatsapp"?: string
                  }
                  Relationships: [
                    
                  ]
                },"variant_costs": {
                  Row: {
                    "actualizado_at": string,"costo_promedio": number,"variant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_at"?: string,"costo_promedio": number,"variant_id": string
                  }
                  Update: {
                    "actualizado_at"?: string,"costo_promedio"?: number,"variant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "variant_costs_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: true
      referencedRelation: "product_variants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "sales_lines_v": {
                  Row: {
                    "canal": string | null,"cantidad": number | null,"color": string | null,"costo": number | null,"descuento": number | null,"fecha": string | null,"fuera_de_caja": boolean | null,"ganancia": number | null,"line_id": string | null,"medio_pago": string | null,"momento": string | null,"numero": string | null,"precio_lista": number | null,"precio_unitario": number | null,"product_id": string | null,"producto": string | null,"ref_id": string | null,"tipo_cliente": string | null,"total": number | null,"unidad": string | null,"variant_id": string | null,"vendedora": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "begin_inventory_op":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"cash_close":
{ Args: { "p_daviplata"?: number,"p_efectivo_contado": number,"p_nequi"?: number,"p_nota"?: string }; Returns: Json
                           },
"cash_correct":
{ Args: { "p_efectivo_contado": number,"p_nota": string,"p_session": string }; Returns: undefined
                           },
"cash_open":
{ Args: { "p_base": number }; Returns: string
                           },
"cash_summary":
{ Args: { "p_session"?: string }; Returns: Json
                           },
"cash_totals":
{ Args: { "p_session": string }; Returns: Json
                           },
"cash_withdraw":
{ Args: { "p_monto": number,"p_motivo": string,"p_tipo": string }; Returns: string
                           },
"create_order":
{ Args: { "payload": Json }; Returns: {
              "codigo": string,"token": string
            }[]
                           },
"inventory_adjust":
{ Args: { "p_cantidad": number,"p_motivo": string,"p_tipo"?: string,"p_variant": string }; Returns: Json
                           },
"inventory_entry":
{ Args: { "payload": Json }; Returns: string
                           },
"inventory_revalue":
{ Args: { "p_costo": number,"p_motivo": string,"p_variant": string }; Returns: undefined
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_loss_reason":
{ Args: { "p_motivo": string }; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"line_total":
{ Args: { "p_cantidad": number,"p_precio": number,"p_unidad": string }; Returns: number
                           },
"list_price":
{ Args: { "p": Omit<Database["public"]['Tables']["products"]['Row'], Database["public"]['Tables']["products"]['ComputedFields']>,"p_tipo": string,"v_precio": number }; Returns: number
                           },
"open_cash_session":
{ Args: { "p_lock"?: boolean }; Returns: string
                           },
"pos_create_sale":
{ Args: { "payload": Json }; Returns: Json
                           },
"pos_fail":
{ Args: { "p_err": Json }; Returns: undefined
                           },
"pos_quick_adjust":
{ Args: { "p_cantidad": number,"p_motivo": string,"p_variant": string }; Returns: Json
                           },
"pos_sale_result":
{ Args: { "p_sale": string }; Returns: Json
                           },
"pos_today":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"pos_void_sale":
{ Args: { "p_motivo": string,"p_sale": string }; Returns: undefined
                           },
"public_price":
{ Args: { "p": Omit<Database["public"]['Tables']["products"]['Row'], Database["public"]['Tables']["products"]['ComputedFields']>,"v_precio": number }; Returns: number
                           },
"report_daily":
{ Args: { "p_canal"?: string,"p_desde": string,"p_hasta": string,"p_tipo"?: string }; Returns: {
              "base": number,"fecha": string,"ganancia": number,"n_ventas": number,"ventas": number
            }[]
                           },
"report_export_lines":
{ Args: { "p_canal"?: string,"p_desde": string,"p_hasta": string,"p_tipo"?: string }; Returns: {
              "canal": string | null,
"cantidad": number | null,
"color": string | null,
"costo": number | null,
"descuento": number | null,
"fecha": string | null,
"fuera_de_caja": boolean | null,
"ganancia": number | null,
"line_id": string | null,
"medio_pago": string | null,
"momento": string | null,
"numero": string | null,
"precio_lista": number | null,
"precio_unitario": number | null,
"product_id": string | null,
"producto": string | null,
"ref_id": string | null,
"tipo_cliente": string | null,
"total": number | null,
"unidad": string | null,
"variant_id": string | null,
"vendedora": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "sales_lines_v"
        isOneToOne: false
        isSetofReturn: true
      } },
"report_lines":
{ Args: { "p_canal": string,"p_desde": string,"p_hasta": string,"p_tipo": string }; Returns: {
              "canal": string | null,
"cantidad": number | null,
"color": string | null,
"costo": number | null,
"descuento": number | null,
"fecha": string | null,
"fuera_de_caja": boolean | null,
"ganancia": number | null,
"line_id": string | null,
"medio_pago": string | null,
"momento": string | null,
"numero": string | null,
"precio_lista": number | null,
"precio_unitario": number | null,
"product_id": string | null,
"producto": string | null,
"ref_id": string | null,
"tipo_cliente": string | null,
"total": number | null,
"unidad": string | null,
"variant_id": string | null,
"vendedora": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "sales_lines_v"
        isOneToOne: false
        isSetofReturn: true
      } },
"report_summary":
{ Args: { "p_canal"?: string,"p_desde": string,"p_hasta": string,"p_tipo"?: string }; Returns: Json
                           },
"report_top":
{ Args: { "p_canal"?: string,"p_desde": string,"p_hasta": string,"p_limit"?: number,"p_por"?: string,"p_tipo"?: string }; Returns: {
              "cantidad": number,"color": string,"ganancia": number,"ingreso": number,"producto": string,"unidad": string,"variant_id": string
            }[]
                           },
"require_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"require_staff":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"search_products":
{ Args: { "q": string }; Returns: {
              "activo": boolean,
"category_id": string | null,
"created_at": string,
"descripcion": string,
"descuento_desde": string | null,
"descuento_hasta": string | null,
"descuento_pct": number | null,
"destacado": boolean,
"id": string,
"minimo": number,
"nombre": string,
"nuevo": boolean,
"peso_g": number | null,
"precio": number,
"salto": number,
"slug": string,
"unidad": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "products"
        isOneToOne: false
        isSetofReturn: true
      } },
"set_order_status":
{ Args: { "p_force"?: boolean,"p_medio_pago"?: string,"p_order": string,"p_status": Database["public"]['Enums']["order_status"] }; Returns: Json
                           },
"staff_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"weighted_average_cost":
{ Args: { "p_cost": number,"p_qty": number,"p_stock": number,"p_unit": number }; Returns: number
                           }
          }
          Enums: {
            "delivery_type": "domicilio"|"recogida"|"corregimiento","free_delivery_mode": "off"|"always"|"threshold","movement_type": "entrada"|"inicial"|"venta_local"|"anulacion_local"|"venta_online"|"anulacion_online"|"ajuste","order_status": "nuevo"|"confirmado"|"entregado"|"cancelado"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "delivery_type": ["domicilio", "recogida", "corregimiento"],"free_delivery_mode": ["off", "always", "threshold"],"movement_type": ["entrada", "inicial", "venta_local", "anulacion_local", "venta_online", "anulacion_online", "ajuste"],"order_status": ["nuevo", "confirmado", "entregado", "cancelado"]
          }
        }
} as const
