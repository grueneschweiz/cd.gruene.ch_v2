/**
 * Texts and bubble of the campaign post ("Wahlkampf-Post"). The image
 * itself (logo, size, photo) lives in the campaignCanvas module.
 */
const state = () => ({
    text: '',
    name: '',
    subline: '',
    textFits: true,
    /** why the text doesn't fit, see BannerEngine.getTextMisfit() */
    textMisfit: null,
    showBubble: true,
    /** see BubbleLanguages; preset from the logo, see MBubbleBlock */
    bubbleLang: null,
    /** the loaded bubble: {image: HTMLImageElement, lang: string} */
    bubble: null,
    bubbleIsLoading: false,
    /** error code of an invalid custom format (see validateSize), null if valid */
    formatError: null,
});

const getters = {
    getText: state => state.text,
    getName: state => state.name,
    getSubline: state => state.subline,
    getTextFits: state => state.textFits,
    getTextMisfit: state => state.textMisfit,
    getShowBubble: state => state.showBubble,
    getBubbleLang: state => state.bubbleLang,
    getBubble: state => state.bubble,
    getBubbleIsLoading: state => state.bubbleIsLoading,
    getFormatError: state => state.formatError,
};

const mutations = {
    setText: (state, text) => state.text = text,
    setName: (state, name) => state.name = name,
    setSubline: (state, subline) => state.subline = subline,
    setTextFits: (state, fits) => state.textFits = fits,
    setTextMisfit: (state, misfit) => state.textMisfit = misfit,
    setShowBubble: (state, show) => state.showBubble = show,
    setBubbleLang: (state, lang) => state.bubbleLang = lang,
    setBubble: (state, bubble) => state.bubble = bubble,
    setBubbleIsLoading: (state, loading) => state.bubbleIsLoading = loading,
    setFormatError: (state, error) => state.formatError = error,
};

const actions = {
    setText: ({commit}, text) => commit('setText', text),
    setName: ({commit}, name) => commit('setName', name),
    setSubline: ({commit}, subline) => commit('setSubline', subline),
    setTextFits: ({commit}, fits) => commit('setTextFits', fits),
    setTextMisfit: ({commit}, misfit) => commit('setTextMisfit', misfit),
    setShowBubble: ({commit}, show) => commit('setShowBubble', show),
    setBubbleLang: ({commit}, lang) => commit('setBubbleLang', lang),
    setBubble: ({commit}, bubble) => commit('setBubble', bubble),
    setBubbleIsLoading: ({commit}, loading) => commit('setBubbleIsLoading', loading),
    setFormatError: ({commit}, error) => commit('setFormatError', error),
};

export default {
    namespaced: true,
    state,
    getters,
    mutations,
    actions,
};
