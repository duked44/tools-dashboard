
$(document).ready(function () {
$('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_btnSubmit').click(function(){
 if($('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_txtName').val().length > 0 && $('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_txtEmail').val().length > 0 && $('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_txtSub').val().length > 0 && $('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_txtMsg').val().length > 0){
   	$('#ctl00_ctl39_g_dc00c13b_ef62_4954_a8b4_c14a890314e5_btnSubmit').attr("disabled", "disabled");
    alert('Valid');	 
   }
  });
});

