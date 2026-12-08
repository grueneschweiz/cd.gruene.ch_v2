import Vue from 'vue';
import Vuex from 'vuex';

import menu from './modules/menu';
import snackbar from "./modules/snackbar";
import user from './modules/user';
import resource from "./modules/resource";
import groups from "./modules/groups";
import counter from "./modules/counter";
import legal from "./modules/legal";
import logos from "./modules/logos";
import canvas, {createCanvasModule} from "./modules/canvas";
import campaign from "./modules/campaign";
import {BackgroundTypes, Formats} from "../service/canvas/Constants";
import {ImageSizeIds, ImageSizes} from "../service/canvas/ImageSizes";

Vue.use(Vuex);

export const store = new Vuex.Store({
    modules: {
        counter,
        menu,
        snackbar,
        user,
        users: resource('users'),
        groups,
        logosManageable: logos('manageable'),
        logosUsable: logos('usable'),
        legal,
        canvas,
        // the campaign post has its own image state, see OCampaignPost
        campaignCanvas: createCanvasModule({
            selectedImageSize: ImageSizes.find(size => size.id === ImageSizeIds.instaPost),
            backgroundType: BackgroundTypes.placeholder,
            format: Formats.digital,
            hasBorder: false,
        }),
        campaign,
    }
});
