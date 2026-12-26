import { NAV_PERANGKAT } from '../config.js';
import { getMeta, getState, list, parseJson, setActiveMapelId, update } from '../store.js';
import { escapeHtml, toast } from '../ui.js';
import { auditConstructiveAlignment, hitungProgres } from '../validators.js';
import identitasMod from './identitas.js';

let filterGuruId = 'all';
let filterStatus = 'all';

const CHECK_MODULES = NAV_PERANGKAT;

export default {
  id: 'admin-dashboard',
  title: 'Beranda',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const state = getState();
    const meta = getMeta();
    const gurus = list('guru');
    const activeGurus = gurus.filter((g) => g.status !== 'Nonaktif');
    const guruMap = new Map(gurus.map((g) => [g.id, g]));
    const allMapels = list('mapel', { unscoped: true });
    const activeMapels = allMapels.filter((m) => m.status !== 'Arsip');

    const mapelStats = allMapels.map((m) => {
      const scopedState = {
        ...state,
        _ui: { ...(state._ui || {}), activeMapelId: m.id }
      };
      const progres = hitungProgres(scopedState);
      const alignment = auditConstructiveAlignment(m.id, state);
      const doneModules = CHECK_MODULES.filter((n) => progres[n.id] === 'selesai').length;
      return { mapel: m, progres, alignment, doneModules };
    });

    const activeStats = mapelStats.filter((x) => x.mapel.status !== 'Arsip');
    const lengkapCount = activeStats.filter((x) => x.progres.supervisi === 'selesai').length;
    const unassignedCount = activeMapels.filter((m) => !m.guruId || !guruMap.has(m.guruId)).length;
    const avgAlign = activeStats.length
      ? Math.round(activeStats.reduce((acc, x) => acc + (x.alignment?.score || 0), 0) / activeStats.length)
      : 0;

    const defaultPwdGurus = activeGurus.filter((g) => String(g.isDefaultPwd) === 'true').length;

    const shownStats = mapelStats.filter(({ mapel, progres }) => {
      if (filterGuruId === 'unassigned') {
        if (mapel.guruId && guruMap.has(mapel.guruId)) return false;
      } else if (filterGuruId !== 'all') {
        if (mapel.guruId !== filterGuruId) return false;
      }
      if (filterStatus === 'lengkap') return progres.supervisi === 'selesai';
      if (filterStatus === 'proses') return progres.supervisi !== 'selesai';
      return true;
    });

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Beranda Admin</h1>
          <p class="workspace-subtitle">Ringkasan guru, mata pelajaran, dan kesiapan perangkat ajar.</p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-soft btn-sm" id="admGoGuru">+ Guru</button>
          <button type="button" class="btn btn-sm" id="admGoMapel">+ Mata Pelajaran</button>
        </div>
      </div>

      ${
        meta.adminIsDefaultPwd === 'true'
          ? `
            <div class="alert alert-warn">
              <div>
                <strong>Peringatan Keamanan:</strong> Akun Admin masih menggunakan kata sandi bawaan (<code>admin123</code>).
                Segera ubah username dan sandi Admin agar data sekolah aman.
              </div>
              <button type="button" class="btn btn-soft btn-xs" id="admFixPwd">Ubah Sandi Admin</button>
            </div>
          `
          : ''
      }

      ${
        unassignedCount > 0
          ? `
            <div class="alert alert-info">
              <div>
                Terdapat <strong>${unassignedCount} mata pelajaran aktif</strong> yang belum memiliki guru pengampu.
                Pilih guru pengampu di bawah atau buka menu Kelola Mapel.
              </div>
              <button type="button" class="btn btn-soft btn-xs" id="admAssignWarn">Atur Penugasan</button>
            </div>
          `
          : ''
      }

      <div class="card card-hero">
        <div class="flex-between" style="gap:16px">
          <div>
            <p class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em">Panel Manajemen Terpusat</p>
            <h2 style="font-size:21px;margin-top:2px">${escapeHtml(meta.namaSekolah || 'Satuan Pendidikan')}</h2>
            <p class="muted" style="margin-top:4px">
              Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')} · Kepala Sekolah: ${escapeHtml(meta.namaKepsek || '-')}
            </p>
            <div class="hero-pills">
              <span class="hero-pill">🛡 Admin: ${escapeHtml(meta.adminNama || meta.adminUsername || 'Admin')}</span>
              <span class="hero-pill">👩‍🏫 ${activeGurus.length} Guru Aktif</span>
              <span class="hero-pill">📚 ${activeMapels.length} Mapel Aktif</span>
              ${defaultPwdGurus > 0 ? `<span class="hero-pill">🔑 ${defaultPwdGurus} akun guru sandi bawaan</span>` : ''}
            </div>
          </div>
          <div style="min-width:170px;text-align:right">
            <div style="font-size:28px;font-weight:800;line-height:1">${lengkapCount}/${activeMapels.length || 0}</div>
            <div class="muted" style="font-size:12px;margin:4px 0 8px">Mapel Siap Supervisi</div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${activeMapels.length ? Math.round((lengkapCount / activeMapels.length) * 100) : 0}%"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-4 mb-12">
        <div class="stat-box accent-blue">
          <div class="stat-label">Guru Pengampu</div>
          <div class="stat-value">${activeGurus.length}</div>
          <div class="stat-note">${gurus.length - activeGurus.length} nonaktif</div>
        </div>
        <div class="stat-box accent-sky">
          <div class="stat-label">Total Mata Pelajaran</div>
          <div class="stat-value">${activeMapels.length}</div>
          <div class="stat-note">${allMapels.length - activeMapels.length} arsip · ${unassignedCount} belum bertuan</div>
        </div>
        <div class="stat-box accent-green">
          <div class="stat-label">Siap Supervisi</div>
          <div class="stat-value">${lengkapCount}</div>
          <div class="stat-note">Dari ${activeMapels.length} mapel aktif</div>
        </div>
        <div class="stat-box accent-indigo">
          <div class="stat-label">Rata-Rata Alignment</div>
          <div class="stat-value">${avgAlign}%</div>
          <div class="stat-note">Keselarasan TP ↔ Soal</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Pantauan Progres Perangkat Semua Mata Pelajaran</h3>
            <p class="card-subtitle">Atur guru pengampu secara langsung atau buka perangkat mapel untuk meninjau dokumen.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <select class="select input-sm" id="admFilterGuru" aria-label="Filter guru pengampu" style="width:auto;min-width:170px">
              <option value="all" ${filterGuruId === 'all' ? 'selected' : ''}>Semua Guru Pengampu</option>
              <option value="unassigned" ${filterGuruId === 'unassigned' ? 'selected' : ''}>Belum Ada Guru</option>
              ${gurus
                .map(
                  (g) =>
                    `<option value="${escapeHtml(g.id)}" ${filterGuruId === g.id ? 'selected' : ''}>${escapeHtml(g.nama)}</option>`
                )
                .join('')}
            </select>
            <select class="select input-sm" id="admFilterStatus" aria-label="Filter kesiapan" style="width:auto">
              <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Semua Status</option>
              <option value="lengkap" ${filterStatus === 'lengkap' ? 'selected' : ''}>Siap Supervisi</option>
              <option value="proses" ${filterStatus === 'proses' ? 'selected' : ''}>Masih Draf / Proses</option>
            </select>
          </div>
        </div>

        ${
          shownStats.length
            ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Mata Pelajaran</th>
                      <th>Kelas / JP</th>
                      <th>Guru Pengampu</th>
                      <th>Kelengkapan Modul</th>
                      <th class="text-center">Alignment</th>
                      <th class="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${shownStats
                      .map(({ mapel, progres, alignment, doneModules }) => {
                        const rombel = parseJson(mapel.daftarRombelJson, []);
                        const pct = Math.round((doneModules / CHECK_MODULES.length) * 100);
                        return `
                          <tr>
                            <td>
                              <strong>${escapeHtml(mapel.namaMapel)}</strong>
                              <div class="muted" style="font-size:11.5px">${escapeHtml(mapel.kodeMapel)} ${mapel.status === 'Arsip' ? '· [Arsip]' : ''}</div>
                            </td>
                            <td>
                              Fase ${escapeHtml(mapel.fase)} · Kls ${escapeHtml(mapel.kelas)}
                              <div class="muted" style="font-size:11.5px">${escapeHtml(mapel.jpPerMinggu)} JP${rombel.length ? ` · ${escapeHtml(rombel.join(', '))}` : ''}</div>
                            </td>
                            <td>
                              <select class="select input-sm adm-quick-assign" data-mapel-id="${escapeHtml(mapel.id)}" aria-label="Guru pengampu ${escapeHtml(mapel.namaMapel)}" style="min-width:170px">
                                <option value="">-- Belum ditugaskan --</option>
                                ${activeGurus
                                  .map(
                                    (g) =>
                                      `<option value="${escapeHtml(g.id)}" ${mapel.guruId === g.id ? 'selected' : ''}>${escapeHtml(g.nama)}</option>`
                                  )
                                  .join('')}
                              </select>
                            </td>
                            <td>
                              <span class="badge ${progres.supervisi === 'selesai' ? 'badge-ok' : doneModules > 0 ? 'badge-warn' : 'badge-muted'}">
                                ${doneModules}/${CHECK_MODULES.length} modul (${pct}%)
                              </span>
                            </td>
                            <td class="text-center">
                              <span class="badge ${alignment.score >= 85 ? 'badge-ok' : alignment.score >= 60 ? 'badge-warn' : 'badge-muted'}">
                                ${alignment.score}%
                              </span>
                            </td>
                            <td class="text-right">
                              <div class="row-actions">
                                <button type="button" class="btn btn-soft btn-xs" data-inspect-mapel="${escapeHtml(mapel.id)}">Pantau</button>
                                <button type="button" class="btn btn-light btn-xs" data-inspect-sup="${escapeHtml(mapel.id)}">Supervisi</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            : `
              <div class="empty-state">
                <h3>Tidak Ada Mata Pelajaran Sesuai Filter</h3>
                <p>Tambahkan mata pelajaran di menu Kelola Mapel atau ubah filter tampilan.</p>
                <button type="button" class="btn" id="admEmptyAddMapel">Buka Kelola Mapel</button>
              </div>
            `
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Pintasan Administrasi Sekolah</h3>
            <p class="card-subtitle">Akses cepat ke manajemen akun guru, identitas kop surat, keamanan, dan cadangan.</p>
          </div>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <button type="button" class="btn btn-light btn-sm" id="admQuickIdentitas">🏫 Identitas &amp; Logo Sekolah</button>
          <button type="button" class="btn btn-light btn-sm" id="admQuickKeamanan">🔐 Keamanan Akun Admin &amp; Guru</button>
          <button type="button" class="btn btn-light btn-sm" id="admQuickBackup">💾 Backup &amp; Restore Data</button>
        </div>
      </div>
    `;

    container.querySelector('#admGoGuru')?.addEventListener('click', () => navigate('admin-guru'));
    container.querySelector('#admGoMapel')?.addEventListener('click', () => navigate('admin-mapel'));
    container.querySelector('#admEmptyAddMapel')?.addEventListener('click', () => navigate('admin-mapel'));
    container.querySelector('#admAssignWarn')?.addEventListener('click', () => navigate('admin-mapel'));
    container.querySelector('#admFixPwd')?.addEventListener('click', () => {
      window.location.hash = '#/admin-pengaturan?tab=keamanan';
    });
    container.querySelector('#admQuickIdentitas')?.addEventListener('click', () => {
      window.location.hash = '#/admin-pengaturan?tab=identitas';
    });
    container.querySelector('#admQuickKeamanan')?.addEventListener('click', () => {
      window.location.hash = '#/admin-pengaturan?tab=keamanan';
    });
    container.querySelector('#admQuickBackup')?.addEventListener('click', () => {
      window.location.hash = '#/admin-pengaturan?tab=backup';
    });

    container.querySelector('#admFilterGuru')?.addEventListener('change', (e) => {
      filterGuruId = e.target.value;
      rerender();
    });
    container.querySelector('#admFilterStatus')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      rerender();
    });

    container.querySelectorAll('.adm-quick-assign').forEach((sel) => {
      sel.addEventListener('change', () => {
        const mId = sel.dataset.mapelId;
        const gId = sel.value;
        update('mapel', mId, { guruId: gId });
        const gName = guruMap.get(gId)?.nama || 'Belum ditugaskan';
        toast(`Guru pengampu diperbarui: ${gName}.`, 'success', 2200);
      });
    });

    container.querySelectorAll('[data-inspect-mapel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveMapelId(btn.dataset.inspectMapel);
        navigate('ape');
      });
    });
    container.querySelectorAll('[data-inspect-sup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveMapelId(btn.dataset.inspectSup);
        navigate('supervisi');
      });
    });
  },

  renderDoc(state) {
    return identitasMod.renderDoc(state);
  }
};
