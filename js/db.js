(function () {
  const cfg = window.FORO_SUPABASE || {};
  const configured = Boolean(
    cfg.url && cfg.anonKey &&
    !cfg.url.includes('YOUR_SUPABASE') &&
    !cfg.anonKey.includes('YOUR_SUPABASE')
  );

  let client = null;
  if (configured && window.supabase?.createClient) {
    client = window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  async function currentUserId() {
    if (!client) return null;
    const { data } = await client.auth.getUser();
    return data?.user?.id || null;
  }

  function cleanRecord(record) {
    return Object.fromEntries(Object.entries(record).filter(([,v]) => v !== undefined));
  }

  window.ForoDB = {
    configured,
    client,

    async loadSiteContent() {
      if (!client) return null;
      const { data, error } = await client.from('site_content').select('payload,updated_at').eq('slug', 'site').maybeSingle();
      if (error) throw error;
      return data?.payload && Object.keys(data.payload).length ? data.payload : null;
    },

    async saveSiteContent(payload, note = 'Publicación desde CMS') {
      if (!client) throw new Error('Supabase no está configurado');
      const updated_by = await currentUserId();
      const { data: saved, error } = await client.from('site_content').upsert({ slug:'site', payload, updated_by }, { onConflict:'slug' }).select('slug,payload,updated_at').single();
      if (error) throw error;
      if (!saved || saved.slug !== 'site') throw new Error('No se confirmó la escritura en site_content. Revisá los permisos RLS del administrador.');
      const { error: revisionError } = await client.from('content_revisions').insert({ slug:'site', payload, note, created_by:updated_by });
      if (revisionError) console.warn(revisionError);
      return saved;
    },

    async listRevisions(limit = 40) {
      if (!client) return [];
      const { data, error } = await client.from('content_revisions').select('id,note,created_at,created_by').eq('slug','site').order('created_at',{ascending:false}).limit(limit);
      if (error) throw error;
      return data || [];
    },

    async getRevision(id) {
      const { data, error } = await client.from('content_revisions').select('payload').eq('id',id).single();
      if (error) throw error;
      return data.payload;
    },

    async listPosts({ admin = false, type = '', limit = 100 } = {}) {
      if (!client) return null;
      let q = client.from('posts').select('*').order('published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(limit);
      if (!admin) q = q.in('status',['published','scheduled']).lte('published_at', new Date().toISOString());
      if (type) q = q.eq('type', type);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },

    async getPostBySlug(slug) {
      if (!client) return null;
      const { data, error } = await client.from('posts').select('*').eq('slug',slug).in('status',['published','scheduled']).lte('published_at',new Date().toISOString()).maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async getPostPreview(token) {
      if (!client) return null;
      const safeToken = String(token || '').trim();
      if (!safeToken) return null;
      const { data, error } = await client.rpc('get_post_preview',{ p_token:safeToken });
      if (error) throw error;
      return data || null;
    },

    async createPostPreviewLink(postId, expiresHours = 168) {
      if (!client) throw new Error('Supabase no está configurado');
      const { data, error } = await client.rpc('create_post_preview_link',{
        p_post_id:postId,
        p_expires_hours:expiresHours
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.token) throw new Error('No se pudo generar el enlace privado');
      return row;
    },

    async revokePostPreviewLinks(postId) {
      if (!client) throw new Error('Supabase no está configurado');
      const { data, error } = await client.rpc('revoke_post_preview_links',{ p_post_id:postId });
      if (error) throw error;
      return data === true;
    },

    async savePost(post) {
      if (!client) throw new Error('Supabase no está configurado');
      const userId = await currentUserId();
      const payload = cleanRecord({ ...post, updated_by:userId, ...(!post.id?{created_by:userId}:{}) });
      // Un registro existente se actualiza por id. Evita conflictos de slug y claves primarias
      // provocados por upserts sobre otro índice único.
      let query;
      if (post.id) {
        const { id, created_at, created_by, ...patch } = payload;
        query = client.from('posts').update(patch).eq('id',id).select().single();
      } else {
        query = client.from('posts').insert(payload).select().single();
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },

    async deletePost(id) {
      const { error } = await client.from('posts').delete().eq('id',id);
      if (error) throw error;
    },

    async listAuthorProfiles() {
      if (!client) return [];
      const { data, error } = await client.from('author_profiles').select('*').order('name',{ascending:true});
      if (error) throw error;
      return data || [];
    },

    async upsertAuthorProfiles(profiles = []) {
      if (!client) throw new Error('Supabase no está configurado');
      const rows = [...new Map((profiles || []).filter(x=>x?.name).map(profile=>{
        const name = String(profile.name || '').trim().replace(/\s+/g,' ');
        const name_key = String(profile.name_key || name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
        return [name_key, cleanRecord({
          name, name_key,
          role: String(profile.role || '').trim(),
          bio_html: String(profile.bio_html || ''),
          photo_url: String(profile.photo_url || '').trim(),
          updated_by: profile.updated_by
        })];
      })).values()];
      if (!rows.length) return [];
      const userId = await currentUserId();
      rows.forEach(row=>{ row.updated_by = userId; });
      const { data, error } = await client.from('author_profiles').upsert(rows,{onConflict:'name_key'}).select();
      if (error) throw error;
      return data || [];
    },

    async listEvents({ admin = false, limit = 100 } = {}) {
      if (!client) return null;
      let q = client.from('events').select('*').order('starts_at',{ascending:true,nullsFirst:false}).limit(limit);
      if (!admin) q = q.eq('status','published');
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },

    async getEventBySlug(slug) {
      if (!client) return null;
      const { data, error } = await client.from('events').select('*').eq('slug',slug).eq('status','published').maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async saveEvent(event) {
      const userId = await currentUserId();
      const { data, error } = await client.from('events').upsert(cleanRecord({...event,updated_by:userId}),{onConflict:'slug'}).select().single();
      if (error) throw error;
      return data;
    },

    async deleteEvent(id) {
      const { error } = await client.from('events').delete().eq('id',id);
      if (error) throw error;
    },

    async submitInquiry(payload) {
      if (!client) throw new Error('Supabase no está configurado');
      const { data, error } = await client.from('inquiries').insert(cleanRecord(payload)).select('id').single();
      if (error) throw error;
      try { await client.functions.invoke('contact-notification',{body:{inquiryId:data.id}}); } catch (e) { console.warn('Notificación por email no disponible', e); }
      return data;
    },

    async listInquiries(limit = 250) {
      if (!client) return [];
      const { data, error } = await client.from('inquiries').select('*').order('created_at',{ascending:false}).limit(limit);
      if (error) throw error;
      return data || [];
    },

    async updateInquiry(id, patch) {
      const { error } = await client.from('inquiries').update(patch).eq('id',id);
      if (error) throw error;
    },

    async registerEvent(payload) {
      if (!client) throw new Error('Supabase no está configurado');
      const { error } = await client.from('event_registrations').insert(payload);
      if (error) throw error;
    },

    async listRegistrations(limit = 500) {
      if (!client) return [];
      const { data, error } = await client.from('event_registrations').select('*,events(title,starts_at)').order('created_at',{ascending:false}).limit(limit);
      if (error) throw error;
      return data || [];
    },

    async subscribeNewsletter(email, name = '', source = 'website') {
      if (!client) throw new Error('Supabase no está configurado');
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!normalizedEmail) throw new Error('Ingresá un email válido');
      const { data, error } = await client.rpc('subscribe_to_newsletter',{
        p_email: normalizedEmail,
        p_name: String(name || '').trim(),
        p_source: String(source || 'website').trim() || 'website'
      });
      if (error) {
        console.error('[Newsletter] Falló subscribe_to_newsletter', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint
        });
        throw error;
      }
      return data;
    },

    async unsubscribeNewsletter(email) {
      if (!client) throw new Error('Supabase no está configurado');
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!normalizedEmail) throw new Error('Ingresá un email válido');
      const { data, error } = await client.rpc('unsubscribe_from_newsletter',{p_email:normalizedEmail});
      if (error) {
        console.error('[Newsletter] Falló unsubscribe_from_newsletter', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint
        });
        throw error;
      }
      return data;
    },

    async listSubscribers() {
      if (!client) return [];
      const rows=[];
      for(let offset=0;;offset+=500){
        const {data,error}=await client.from('newsletter_subscribers').select('*').order('id').range(offset,offset+499);
        if(error) throw error;
        rows.push(...data); if(data.length<500) return rows;
      }
    },
    async listNewsletterGroups(){ const {data,error}=await client.from('newsletter_groups').select('*').order('name'); if(error) throw error; return data; },
    async saveNewsletterGroup(name,ids){const {error}=await client.from('newsletter_groups').upsert({name,subscriber_ids:ids},{onConflict:'name'});if(error)throw error;},
    async listDeliveries(id){const rows=[];for(let i=0;;i+=500){const {data,error}=await client.from('newsletter_deliveries').select('email,status,error_message,sent_at').eq('campaign_id',id).order('id').range(i,i+499);if(error)throw error;rows.push(...data);if(data.length<500)return rows;}},

    async updateSubscriber(id, patch) {
      const { error } = await client.from('newsletter_subscribers').update(patch).eq('id',id);
      if (error) throw error;
    },

    async listCampaigns(limit = 100) {
      if (!client) return [];
      const { data, error } = await client.from('newsletter_campaigns').select('*').order('created_at',{ascending:false}).limit(limit);
      if (error) throw error;
      return data || [];
    },

    async saveCampaign(campaign) {
      const userId = await currentUserId();
      const payload = cleanRecord({...campaign,updated_by:userId});
      if (!payload.created_by) payload.created_by = userId;
      const { data, error } = await client.from('newsletter_campaigns').upsert(payload).select().single();
      if (error) throw error;
      return data;
    },

    async sendCampaign(campaignId, expectedIds, expectedMode, expectedEmail, first) {
      if (!client) throw new Error('Supabase no está configurado');
      const { data, error } = await client.functions.invoke('send-newsletter-v55',{body:{campaignId,expectedIds,expectedMode,expectedEmail,first,protocol:55}});
      if (error) { const detail=await error.context?.json?.().catch(()=>null); throw new Error(detail?.error||error.message); }
      if(data?.protocol!==55) throw new Error('Función V55 no confirmada; revisar historial antes de reintentar');
      return data;
    },

    async uploadMedia(file) {
      if (!client) throw new Error('Supabase no está configurado');
      const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
      const base = file.name.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-|-$/g,'') || 'asset';
      const path = `site/${new Date().toISOString().slice(0,10)}/${Date.now()}-${base}.${ext}`;
      const { error } = await client.storage.from('foro-media').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type||undefined});
      if (error) throw error;
      const { data:publicData } = client.storage.from('foro-media').getPublicUrl(path);
      const userId = await currentUserId();
      const record = {name:file.name,path,url:publicData.publicUrl,mime_type:file.type||null,size_bytes:file.size||null,created_by:userId};
      const { data, error:recordError } = await client.from('media_assets').insert(record).select().single();
      if (recordError) throw recordError;
      return data;
    },

    async listMedia(limit = 500) {
      if (!client) return [];
      const { data, error } = await client.from('media_assets').select('*').order('created_at',{ascending:false}).limit(limit);
      if (error) throw error;
      return data || [];
    },

    async deleteMedia(asset) {
      if (asset?.path) {
        const { error } = await client.storage.from('foro-media').remove([asset.path]);
        if (error) throw error;
      }
      if (asset?.id) {
        const { error } = await client.from('media_assets').delete().eq('id',asset.id);
        if (error) throw error;
      }
    }
  };
})();
