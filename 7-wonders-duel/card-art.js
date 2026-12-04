// Licensed Board Game Arena artwork. Image rights belong to Repos Production.
// https://github.com/koenheltzel/bga-sevenwondersduel
async function loadDuelCardArt(destination, onReady) {
    const base = 'https://raw.githubusercontent.com/koenheltzel/bga-sevenwondersduel/f023693fa764eedbfea5f858749a09253e6064f3/img/';
    // Grid order follows the published BGA image sheets. Blank cells have no exact match in this app.
    const atlases = [
      { file: 'buildings_v3%402X.jpg', columns: 12, rows: 8, ids: [
        'lumber_yard', 'stone_pit', 'clay_pool', 'logging_camp', 'quarry', 'clay_pit', 'glassworks', 'press', 'stable', 'garrison', 'palisade', 'guard_tower',
        'scriptorium', 'workshop', 'pharmacist', 'apothecary', 'tavern', 'stone_reserve', 'clay_reserve', 'wood_reserve', 'theater', 'altar', 'baths', 'sawmill',
        'shelf_quarry', 'brickyard', 'glass_blower', 'drying_room', 'horse_breeders', 'barracks', 'walls', 'archery_range', 'parade_ground', 'school', 'laboratory', 'dispensary',
        'library', 'brewery', 'forum', 'caravansery', 'customs_house', 'temple', 'statue', 'tribunal', 'aqueduct', 'rostrum', 'circus', 'arsenal',
        'siege_workshop', 'fortifications', 'pretorium', 'academy', 'university', 'study', 'observatory', 'arena', 'chamber_of_commerce', 'port', 'lighthouse', 'armory',
        'palace', 'gardens', 'pantheon', 'town_hall', 'senate', 'obelisk', 'merchants_guild', 'shipowners_guild', 'builders_guild', 'magistrates_guild', 'scientists_guild', 'moneylenders_guild',
        'tacticians_guild', 'senator_left', 'senator_center', 'senator_right', 'senator_conspirator', 'grand_temple_mesopotamian', 'grand_temple_phoenician', 'grand_temple_greek', 'grand_temple_egyptian', 'grand_temple_roman', 'age1_back', 'age2_back',
        'age3_back', null, 'senator_back', null, null, null, null, null, null, null, null, null,
      ] },
      { file: 'wonders_v3%402X.jpg', columns: 5, rows: 4, ids: [
        'the_pyramids', 'the_colossus', 'the_great_lighthouse', 'the_temple_of_artemis', 'the_mausoleum',
        'the_great_library', 'piraeus', 'the_hanging_gardens', 'the_statue_of_zeus', 'the_sphinx',
        'the_appian_way', 'circus_maximus', 'curia_julia', 'knossos', 'the_sanctuary',
        'the_divine_theater', null, null, null, null,
      ] },
      { file: 'pantheon_divinities%402X.jpg', columns: 6, rows: 4, ids: [
        'enki', 'ishtar', 'nisaba', 'astarte', 'baal', 'tanit',
        'aphrodite', 'hades', 'zeus', 'anubis', 'isis', 'ra',
        'mars', 'minerva', 'neptune', 'gate', null, null,
        null, null, null, null, null, null,
      ] },
      { file: 'progress_tokens_v3%402X.jpg', columns: 4, rows: 4, ids: [
        'progress_agriculture', 'progress_architecture', 'progress_economy', 'progress_law',
        'progress_masonry', 'progress_mathematics', 'progress_philosophy', 'progress_strategy',
        'progress_theology', 'progress_urbanism',
      ] },
      { file: 'agora_conspiracies%402X.jpg', columns: 6, rows: 3, ids: [
        'conspiracy_extortion', null, null, null, null, 'conspiracy_coup',
        null, null, null, 'conspiracy_espionage', null, null,
        null, null, null, 'conspiracy_sabotage', null, null,
      ] },
    ];

    const jobs = atlases.map(async ({ file, columns, rows, ids }) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.src = base + file;
        await image.decode();
        const width = image.naturalWidth / columns;
        const height = image.naturalHeight / rows;
        if (!Number.isInteger(width) || !Number.isInteger(height)) throw new Error('Unexpected card atlas dimensions');
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) return;

        for (const [index, id] of ids.entries()) {
            if (!id) continue;
            const x = (index % columns) * width;
            const y = Math.floor(index / columns) * height;
            context.drawImage(image, x, y, width, height, 0, 0, width, height);
            const blob = await new Promise(resolve => canvas.toBlob(resolve));
            if (blob) {
              const url = URL.createObjectURL(blob);
              destination[id] = url;
              if (id === 'senator_back') destination.conspiracy_back = url;
          }
        }
        onReady();
    });
    await Promise.allSettled(jobs);
}
