/* Read the existing SOTW preference only; never write to the main reader's state. */
(function(){try{const saved=JSON.parse(localStorage.getItem('sotw.mobile.reader.independent.v1')||'{}');if(saved.theme==='light')document.documentElement.dataset.suiteTheme='light';else document.documentElement.dataset.suiteTheme='dark'}catch{document.documentElement.dataset.suiteTheme='dark'}})();
